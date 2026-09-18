const { randomUUID } = require('crypto');
const Meeting = require('../models/meeting.model');
const DraftBacklog = require('../models/draft-backlog.model');
const { pool } = require('../config/pg');
const { callTranscriptionAgent, callTextTranscriptionAgent } = require('../services/meeting.service');
const { extractText } = require('../utils/extractText');
const { successResponse, errorResponse } = require('../utils/responseHelper');

// Confirms the requesting user is the PM of a draft's project. Draft routes carry
// only draftId, so membership is checked after the draft is loaded.
const assertDraftPM = async (draft, userId) => {
    const result = await pool.query(
        `SELECT role FROM project_members WHERE project_id = $1 AND user_id = $2`,
        [draft.project_id, userId]
    );
    return result.rows.length > 0 && result.rows[0].role === 'PM';
};

// ── POST /api/meetings/:id/upload ─────────────────────────────────────────────
const uploadMeeting = async (req, res) => {
    try {
        if (!req.file) return errorResponse(res, 400, 'Audio file is required');

        const job_id = randomUUID();
        const meeting = await Meeting.create({
            project_id: req.params.id,
            job_id,
            audio_path: req.file.path,
            status: 'pending',
        });

        // Background — do NOT await. Returns 202 immediately.
        callTranscriptionAgent(req.file.path, meeting._id, req.params.id, job_id);

        return res.status(202).json({
            success: true,
            message: 'Audio uploaded. Transcription in progress.',
            data: { job_id, meeting_id: meeting._id },
        });
    } catch (error) {
        return errorResponse(res, 500, error.message);
    }
};

// ── POST /api/meetings/:id/upload-text ────────────────────────────────────────
const uploadText = async (req, res) => {
    try {
        const { text } = req.body;
        if (!text) return errorResponse(res, 400, 'Text content is required');

        const job_id = randomUUID();
        const meeting = await Meeting.create({
            project_id: req.params.id,
            job_id,
            status: 'pending',
        });

        callTextTranscriptionAgent(text, meeting._id, req.params.id, job_id);

        return res.status(202).json({
            success: true,
            message: 'Text submitted. Processing in progress.',
            data: { job_id, meeting_id: meeting._id },
        });
    } catch (error) {
        return errorResponse(res, 500, error.message);
    }
};

// ── POST /api/meetings/:id/upload-document ────────────────────────────────────
// PM uploads a requirements document (.txt/.md/.docx/.pdf). We extract its text
// and feed it through the same AI pipeline as meeting notes → planning agent.
const uploadDocument = async (req, res) => {
    try {
        if (!req.file) return errorResponse(res, 400, 'A document file is required');

        const text = (await extractText(req.file.buffer, req.file.originalname)).trim();
        if (text.length < 30) {
            return errorResponse(res, 400, 'Could not read meaningful text from this document.');
        }

        const job_id = randomUUID();
        const meeting = await Meeting.create({
            project_id:   req.params.id,
            job_id,
            source_name:  req.file.originalname,
            status:       'pending',
        });

        // Same background pipeline as upload-text → Planning Agent extracts the backlog
        callTextTranscriptionAgent(text, meeting._id, req.params.id, job_id);

        return res.status(202).json({
            success: true,
            message: 'Document uploaded. Extraction in progress.',
            data: { job_id, meeting_id: meeting._id, source_name: req.file.originalname },
        });
    } catch (error) {
        return errorResponse(res, 500, error.message);
    }
};

// ── GET /api/meetings/:id/status/:jobId ───────────────────────────────────────
const getMeetingStatus = async (req, res) => {
    try {
        const meeting = await Meeting.findOne({ job_id: req.params.jobId });
        if (!meeting) return errorResponse(res, 404, 'Meeting not found');

        // Planning Agent stores the draft keyed by job_id
        const draft_backlog = meeting.status === 'extracted'
            ? await DraftBacklog.findOne({ job_id: meeting.job_id })
            : null;

        return successResponse(res, 200, 'Status retrieved', {
            status:              meeting.status,
            transcript:          meeting.transcript_text || null,
            confidence_score:    meeting.confidence_score ?? null,
            fail_safe_triggered: meeting.fail_safe_triggered,
            error_message:       meeting.error_message   || null,
            draft_backlog,
        });
    } catch (error) {
        return errorResponse(res, 500, error.message);
    }
};

// ── GET /api/meetings/:id ─────────────────────────────────────────────────────
const listMeetings = async (req, res) => {
    try {
        const meetings = await Meeting.find({ project_id: req.params.id })
            .sort({ created_at: -1 })
            .select('-transcript_text');
        return successResponse(res, 200, 'Meetings retrieved', meetings);
    } catch (error) {
        return errorResponse(res, 500, error.message);
    }
};

// ── GET /api/meetings/draft/:draftId ──────────────────────────────────────────
const getDraft = async (req, res) => {
    try {
        const draft = await DraftBacklog.findById(req.params.draftId);
        if (!draft) return errorResponse(res, 404, 'Draft not found');
        if (!(await assertDraftPM(draft, req.user.userId))) {
            return errorResponse(res, 403, 'Only PM can view drafts');
        }
        return successResponse(res, 200, 'Draft retrieved', draft);
    } catch (error) {
        return errorResponse(res, 500, error.message);
    }
};

// ── PUT /api/meetings/draft/:draftId ──────────────────────────────────────────
// PM saves the edited backlog (Requirements Review screen). Accepts the full
// edited backlog so the frontend can do local Undo/Redo then persist once.
const updateDraft = async (req, res) => {
    try {
        const draft = await DraftBacklog.findById(req.params.draftId);
        if (!draft) return errorResponse(res, 404, 'Draft not found');
        if (!(await assertDraftPM(draft, req.user.userId))) {
            return errorResponse(res, 403, 'Only PM can edit drafts');
        }

        const { backlog, action_items, risks } = req.body;
        if (backlog !== undefined)      { draft.backlog = backlog; draft.markModified('backlog'); }
        if (action_items !== undefined) { draft.action_items = action_items; }
        if (risks !== undefined)        { draft.risks = risks; }
        draft.updated_at = new Date();
        await draft.save();

        return successResponse(res, 200, 'Draft updated', draft);
    } catch (error) {
        return errorResponse(res, 500, error.message);
    }
};

// ── DELETE /api/meetings/draft/:draftId ───────────────────────────────────────
const deleteDraft = async (req, res) => {
    try {
        const draft = await DraftBacklog.findById(req.params.draftId);
        if (!draft) return errorResponse(res, 404, 'Draft not found');
        if (!(await assertDraftPM(draft, req.user.userId))) {
            return errorResponse(res, 403, 'Only PM can delete drafts');
        }
        await DraftBacklog.deleteOne({ _id: draft._id });
        return successResponse(res, 200, 'Draft discarded');
    } catch (error) {
        return errorResponse(res, 500, error.message);
    }
};

// ── POST /api/meetings/draft/:draftId/approve ─────────────────────────────────
// Atomic Mongo -> Postgres promotion. Iterates the agent's nested structure:
// backlog.epics[].user_stories[].tasks[]. Generates fresh UUIDs for all PG PKs.
const approveDraft = async (req, res) => {
    const client = await pool.connect();
    let began = false;
    try {
        const draft = await DraftBacklog.findById(req.params.draftId);
        if (!draft) return errorResponse(res, 404, 'Draft not found');
        if (!(await assertDraftPM(draft, req.user.userId))) {
            return errorResponse(res, 403, 'Only PM can approve drafts');
        }

        const epics = draft.backlog?.epics || [];
        if (!epics.length) {
            return errorResponse(res, 400, 'Cannot approve an empty backlog.');
        }

        await client.query('BEGIN');
        began = true;

        for (const epic of epics) {
            const epicId = randomUUID();
            await client.query(
                `INSERT INTO epics (epic_id, project_id, title, description) VALUES ($1, $2, $3, $4)`,
                [epicId, draft.project_id, epic.title || 'Untitled Epic', epic.description || '']
            );

            for (const story of epic.user_stories || []) {
                const storyId = randomUUID();
                // The agent's story "title" is its user-story description ("As a ...")
                await client.query(
                    `INSERT INTO stories (story_id, epic_id, title, acceptance_criteria, story_points)
                     VALUES ($1, $2, $3, $4, $5)`,
                    [
                        storyId,
                        epicId,
                        story.description || story.title || 'Untitled Story',
                        story.acceptance_criteria || '',
                        story.story_points ?? 0,   // carry story points (Phase-3 defect fix)
                    ]
                );

                for (const task of story.tasks || []) {
                    // sprint_id left NULL — tasks enter the backlog until Generate Plan assigns sprints
                    await client.query(
                        `INSERT INTO tasks (task_id, story_id, title, description, status, estimated_hours)
                         VALUES ($1, $2, $3, $4, 'backlog', $5)`,
                        [
                            randomUUID(),
                            storyId,
                            task.title || 'Untitled Task',
                            task.description || '',
                            task.estimated_hours || 0,
                        ]
                    );
                }
            }
        }

        await client.query('COMMIT');

        await DraftBacklog.updateOne({ _id: draft._id }, { status: 'approved' });
        if (draft.meeting_id) {
            await Meeting.findByIdAndUpdate(draft.meeting_id, { status: 'approved' });
        }

        return successResponse(res, 200, 'Backlog committed to project', { projectId: draft.project_id });
    } catch (error) {
        if (began) await client.query('ROLLBACK');
        return errorResponse(res, 500, error.message);
    } finally {
        client.release();
    }
};

module.exports = {
    uploadMeeting, uploadText, uploadDocument, getMeetingStatus, listMeetings,
    getDraft, updateDraft, deleteDraft, approveDraft,
};
