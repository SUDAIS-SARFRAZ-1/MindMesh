const FormData = require('form-data');
const fs = require('fs');
const axios = require('axios');
const Meeting = require('../models/meeting.model');
const projectModel = require('../models/project.model');
const { sendNotification } = require('./notification.service');

const MEETING_AGENT_URL  = process.env.MEETING_AGENT_URL  || 'http://localhost:8001';
const PLANNING_AGENT_URL = process.env.PLANNING_AGENT_URL || 'http://localhost:8002';

// Poll MongoDB for the meeting agent to finish. The agent processes audio in a
// background thread and writes status → "transcribed"/"failed", so we never hold
// a long HTTP connection (works for audio of any length).
// Returns the transcript on success, or null on failure/timeout.
const waitForTranscription = async (jobId, { intervalMs = 5000, maxMs = 90 * 60 * 1000 } = {}) => {
    const start = Date.now();
    while (Date.now() - start < maxMs) {
        await new Promise((r) => setTimeout(r, intervalMs));
        const m = await Meeting.findOne({ job_id: jobId })
            .select('status transcript_text error_message')
            .lean();
        if (!m) continue;
        if (m.status === 'failed') {
            console.warn(`[Meeting Agent] Job ${jobId} failed in agent: ${m.error_message || '(no detail)'}`);
            return null;
        }
        if (m.status === 'transcribed') return m.transcript_text || '';
    }
    console.error(`[Meeting Agent] Job ${jobId} timed out after ${Math.round(maxMs / 60000)} min of polling.`);
    await Meeting.findOneAndUpdate({ job_id: jobId }, { status: 'failed', error_message: 'Transcription timed out.' });
    return null;
};

// Background pipeline after the upload endpoint returns 202.
// 1. POST audio to Meeting Agent /v1/transcribe — it returns 202 immediately and
//    transcribes in the background, writing status/transcript to MongoDB.
// 2. Poll MongoDB until transcribed; then call the Planning Agent.
const callTranscriptionAgent = async (audioFilePath, meetingId, projectId, jobId) => {
    try {
        const form = new FormData();
        form.append('audio',      fs.createReadStream(audioFilePath));
        form.append('meeting_id', meetingId.toString());
        form.append('job_id',     jobId);
        form.append('project_id', projectId.toString());

        // Short timeout: this only covers the upload + the agent's 202 ack.
        await axios.post(
            `${MEETING_AGENT_URL}/v1/transcribe`,
            form,
            {
                headers: form.getHeaders(),
                timeout: 300_000,                 // 5 min is plenty to upload + ack
                maxBodyLength: Infinity,
                maxContentLength: Infinity,
            }
        );

        // Wait for the background transcription to land in MongoDB.
        const transcript = await waitForTranscription(jobId);
        if (transcript == null) return; // already marked failed

        const wordCount = transcript.trim().split(/\s+/).filter(Boolean).length;
        if (wordCount >= 10) {
            await callPlanningAgent(transcript, meetingId, projectId, jobId);
        } else {
            const reason = wordCount === 0
                ? 'No speech detected in the audio — the recording may be silent or corrupted.'
                : `Transcript too short (${wordCount} words) — the recording may be too brief or mostly noise.`;
            console.warn(`[Meeting Agent] Unusable transcript for job ${jobId}: ${reason}`);
            await Meeting.findOneAndUpdate({ job_id: jobId }, { status: 'failed', error_message: reason });
        }
    } catch (error) {
        const detail = error.response
            ? `HTTP ${error.response.status}: ${JSON.stringify(error.response.data)}`
            : `Node error [${error.code}]: ${error.message}`;
        console.error(`[Meeting Agent] Job ${jobId} failed — ${detail}`);
        await Meeting.findOneAndUpdate({ job_id: jobId }, { status: 'failed' });
    }
};

// Text notes path (no audio).
const callTextTranscriptionAgent = async (text, meetingId, projectId, jobId) => {
    try {
        const form = new FormData();
        form.append('text',       text);
        form.append('meeting_id', meetingId.toString());
        form.append('job_id',     jobId);
        form.append('project_id', projectId.toString());

        const { data } = await axios.post(
            `${MEETING_AGENT_URL}/v1/transcribe-text`,
            form,
            { headers: form.getHeaders(), timeout: 60_000 }
        );

        if (data.status === 'transcribed' && data.transcript) {
            await callPlanningAgent(data.transcript, meetingId, projectId, jobId);
        }
    } catch (error) {
        console.error(`[Meeting Agent] Text transcription failed for job ${jobId}: ${error.response?.data?.detail || error.message}`);
        await Meeting.findOneAndUpdate({ job_id: jobId }, { status: 'failed' });
    }
};

// Planning Agent writes the draft_backlog to MongoDB itself and sets the
// meeting status to "extracted". Node awaits it, then notifies the PM that
// the draft is ready for review (the "meeting_ready" WebSocket event).
const callPlanningAgent = async (transcript, meetingId, projectId, jobId) => {
    try {
        await Meeting.findOneAndUpdate({ job_id: jobId }, { status: 'extracting' });

        await axios.post(
            `${PLANNING_AGENT_URL}/v1/extract`,
            {
                transcript,
                meeting_id: meetingId.toString(),
                job_id:     jobId,
                project_id: projectId.toString(),
            },
            { timeout: 300_000 } // 5 min — Gemini extraction can be slow
        );

        // Agent set status=extracted + wrote the draft. Notify the PM.
        const pmUserId = await projectModel.findProjectPM(projectId);
        if (pmUserId) {
            await sendNotification(
                pmUserId,
                'meeting_ready',
                'Meeting analysis complete. Your draft backlog is ready for review.',
                projectId
            );
        }
    } catch (error) {
        console.error(`[Planning Agent] Extraction failed for job ${jobId}: ${error.response?.data?.detail || error.message}`);
        await Meeting.findOneAndUpdate({ job_id: jobId }, { status: 'failed' });
    }
};

module.exports = { callTranscriptionAgent, callTextTranscriptionAgent };
