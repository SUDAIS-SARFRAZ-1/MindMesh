import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Check, Upload, Mic, Zap, ChevronDown, ChevronRight, CheckSquare,
  Square, FileAudio, Sparkles, Layers, BookOpen, ArrowRight, Loader2,
  Pencil, Trash2, Plus, Save, RotateCcw,
} from 'lucide-react';
import { useProject } from '../context/ProjectContext';
import * as meetingApi from '../api/meetingApi';
import { toast } from '../lib/toast';
import Sidebar from './Sidebar';

const deepClone  = (o) => JSON.parse(JSON.stringify(o));
const emptyTask  = () => ({ title: 'New task', estimated_hours: 2, dependencies: [] });
const emptyStory = () => ({ description: 'As a user, I want …', acceptance_criteria: '', story_points: 3, priority: 'Medium', tasks: [emptyTask()] });

// Must match the multer limit in MindMesh-Backend/src/config/multer.js
const MAX_AUDIO_BYTES = 1024 * 1024 * 1024; // 1 GB

// Stable waveform shape — computed once at module load
const WAVEFORM_BARS = [3,5,8,6,9,12,7,14,16,11,8,5,10,6,4,7,11,9,13,8,5,9,6,3].map((base, i) => ({
  base,
  delay: (i % 8) * 90,
}));

const formatTime = (s) =>
  `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

const STAGES = [
  { key: 'uploading',    label: 'Uploading audio',           sub: 'Transferring file to the server',     Icon: Upload },
  { key: 'transcribing', label: 'Transcribing speech',       sub: 'Whisper STT converting audio to text', Icon: Mic    },
  { key: 'extracting',   label: 'Extracting requirements',   sub: 'AI building epics, stories & tasks',    Icon: Zap    },
  { key: 'extracted',    label: 'Analysis complete',         sub: 'Draft backlog ready for review',        Icon: Check  },
];

const stageIndex = (status) => ({
  uploading:   0,
  pending:     1, processing: 1,
  transcribed: 2, extracting: 2,
  extracted:   3, approved: 3,
}[status] ?? 0);

// ── Main component ────────────────────────────────────────────────────────────
const HomeMeetingWorkspace = ({ onNavigate }) => {
  const { activeProject, selectMeeting } = useProject();

  const [step, setStep]               = useState('upload');
  const [processStatus, setProcessStatus] = useState('uploading');
  const [jobUuid, setJobUuid]         = useState(null);
  const [draft, setDraft]             = useState(null);
  const [uploadError, setUploadError] = useState('');

  const fileInputRef                  = useRef();

  const [isRecording, setIsRecording]           = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const mediaRecorderRef = useRef(null);
  const chunksRef        = useRef([]);
  const timerRef         = useRef(null);

  const [expandedEpics, setExpandedEpics]   = useState({});
  const [approving, setApproving]           = useState(false);
  const [approveError, setApproveError]     = useState('');

  // ── Guard ─────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!activeProject?.id) onNavigate('dashboard');
  }, [activeProject?.id, onNavigate]);

  // ── Poll after upload ─────────────────────────────────────────────────────
  useEffect(() => {
    if (!jobUuid || !activeProject?.id) return;

    const interval = setInterval(async () => {
      try {
        const { data } = await meetingApi.getMeetingStatus(activeProject.id, jobUuid);
        const { status, draft_backlog, fail_safe_triggered, error_message } = data.data;
        setProcessStatus(status);

        if (status === 'failed') {
          clearInterval(interval);
          setUploadError(
            error_message
              || (fail_safe_triggered
                ? 'Transcription confidence was too low. Please re-record in a quieter environment or use the text input instead.'
                : 'Processing failed. Please try uploading the audio again.')
          );
          setStep('upload');
          return;
        }

        if (status === 'extracted' || status === 'approved') {
          clearInterval(interval);
          if (draft_backlog) {
            setDraft(draft_backlog);
            const expanded = {};
            (draft_backlog.backlog?.epics ?? []).forEach((_, i) => { expanded[i] = true; });
            setExpandedEpics(expanded);
            selectMeeting({ job_id: jobUuid, status, draft_backlog });
          }
          setStep('review');
        }
      } catch {
        clearInterval(interval);
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [jobUuid, activeProject?.id, selectMeeting]);

  // ── Audio upload ──────────────────────────────────────────────────────────
  const handleAudioUpload = useCallback(async (fileOrBlob, filename) => {
    if (!activeProject?.id) return;
    setUploadError('');

    if (fileOrBlob.size > MAX_AUDIO_BYTES) {
      setUploadError('File is too large. Maximum audio upload size is 1 GB.');
      return;
    }

    setStep('processing');
    setProcessStatus('uploading');

    const formData = new FormData();
    const file = fileOrBlob instanceof File
      ? fileOrBlob
      : new File([fileOrBlob], filename, { type: 'audio/webm' });
    formData.append('audio', file);

    try {
      const { data } = await meetingApi.uploadAudio(activeProject.id, formData);
      setJobUuid(data.data.job_id);
      setProcessStatus('processing');
    } catch (err) {
      setUploadError(err.response?.data?.message || 'Upload failed. Please try again.');
      setStep('upload');
    }
  }, [activeProject]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) handleAudioUpload(file, file.name);
    e.target.value = '';
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) handleAudioUpload(file, file.name);
  };

  // ── Recording ─────────────────────────────────────────────────────────────
  const handleStartRecording = async () => {
    setUploadError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      recorder.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        handleAudioUpload(blob, `recording-${Date.now()}.webm`);
      };
      recorder.start(1000);
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
      setRecordingSeconds(0);
      timerRef.current = setInterval(() => setRecordingSeconds((s) => s + 1), 1000);
    } catch {
      setUploadError('Microphone access denied. Please allow microphone permissions.');
    }
  };

  const handleStopRecording = () => {
    mediaRecorderRef.current?.stop();
    setIsRecording(false);
    clearInterval(timerRef.current);
  };

  // ── Approve ───────────────────────────────────────────────────────────────
  const handleApprove = async () => {
    if (!draft?._id) return;
    setApproveError('');
    setApproving(true);
    try {
      await meetingApi.approveDraft(draft._id);
      onNavigate('planning');
    } catch (err) {
      setApproveError(err.response?.data?.message || 'Approval failed. Please try again.');
      setApproving(false);
    }
  };

  const STEPS = ['upload', 'processing', 'review'];
  const stepIdx = STEPS.indexOf(step);

  return (
    <div className="flex min-h-screen bg-slate-50 font-sans">
      <Sidebar activePage="home-meetings" onNavigate={onNavigate} />
      <div className="flex-1 ml-64 overflow-y-auto h-screen">

        {/* ── Gradient header ── */}
        <div className="relative overflow-hidden bg-gradient-to-br from-violet-600 via-indigo-600 to-blue-600 px-8 pt-7 pb-10">
          <div className="absolute -top-12 -right-8 w-56 h-56 bg-white/5 rounded-full blur-3xl" />
          <div className="absolute bottom-0 left-40 w-36 h-36 bg-white/5 rounded-full blur-2xl" />

          <div className="relative flex items-center justify-between">
            <div className="flex items-center gap-3">
              {step !== 'upload' && (
                <button onClick={() => setStep('upload')}
                  className="text-white/80 hover:text-white text-sm font-medium flex items-center gap-1">
                  ← Back
                </button>
              )}
              <div>
                <p className="text-indigo-200 text-sm font-medium mb-0.5">{activeProject?.name || 'Project'}</p>
                <h1 className="text-2xl font-bold text-white flex items-center gap-2"><Mic size={22} /> Meeting Intelligence</h1>
              </div>
            </div>

            {/* Step pills */}
            <div className="hidden sm:flex items-center gap-2">
              {STEPS.map((s, i) => (
                <div key={s} className="flex items-center gap-2">
                  <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold transition-all ${
                    step === s ? 'bg-white text-indigo-600'
                    : stepIdx > i ? 'bg-white/25 text-white'
                    : 'bg-white/10 text-white/60'}`}>
                    <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] ${
                      step === s ? 'bg-indigo-600 text-white' : stepIdx > i ? 'bg-white text-indigo-600' : 'bg-white/20'}`}>
                      {stepIdx > i ? <Check size={10} /> : i + 1}
                    </span>
                    <span className="capitalize">{s}</span>
                  </div>
                  {i < 2 && <ChevronRight size={14} className="text-white/40" />}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── Content ── */}
        <div className="px-8 -mt-5 pb-10 max-w-5xl mx-auto">

          {/* ════ UPLOAD ════ */}
          {step === 'upload' && (
            <div className="space-y-5 pt-10">
              {uploadError && (
                <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700">{uploadError}</div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

                {/* Upload card */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 flex flex-col">
                  <div className="flex items-center gap-3 mb-5">
                    <div className="w-11 h-11 rounded-xl bg-blue-50 flex items-center justify-center text-blue-500">
                      <FileAudio size={22} />
                    </div>
                    <div>
                      <h3 className="font-bold text-gray-800">Upload Audio</h3>
                      <p className="text-xs text-gray-400">From a recorded meeting</p>
                    </div>
                  </div>
                  <input ref={fileInputRef} type="file" accept="audio/*" className="hidden" onChange={handleFileChange} />
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={handleDrop}
                    className="flex-1 border-2 border-dashed border-gray-200 hover:border-indigo-400 hover:bg-indigo-50/50 transition-all rounded-2xl flex flex-col items-center justify-center p-8 text-center cursor-pointer group min-h-[230px]"
                  >
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-500 flex items-center justify-center text-white mb-4 group-hover:scale-105 transition-transform shadow-lg shadow-indigo-200">
                      <Upload size={28} />
                    </div>
                    <p className="font-semibold text-gray-700 mb-1">Click or drag to upload</p>
                    <p className="text-xs text-gray-400 mb-4">.mp3, .wav, .webm, .ogg, .m4a · up to 1 GB</p>
                    <span className="bg-white border border-gray-200 text-gray-600 font-medium px-4 py-2 rounded-lg text-sm group-hover:border-indigo-400 group-hover:text-indigo-600 transition-colors">
                      Browse Files
                    </span>
                  </div>
                </div>

                {/* Record card */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 flex flex-col">
                  <div className="flex items-center gap-3 mb-5">
                    <div className="w-11 h-11 rounded-xl bg-red-50 flex items-center justify-center text-red-500">
                      <Mic size={22} />
                    </div>
                    <div>
                      <h3 className="font-bold text-gray-800">Live Recording</h3>
                      <p className="text-xs text-gray-400">Capture audio right now</p>
                    </div>
                  </div>
                  <div className="flex-1 flex flex-col items-center justify-center p-6 bg-gradient-to-b from-slate-50 to-white rounded-2xl border border-gray-100 min-h-[230px]">
                    {/* Waveform */}
                    <div className="flex items-center gap-[3px] mb-6 h-14">
                      {WAVEFORM_BARS.map(({ base, delay }, i) => (
                        <div key={i}
                          className={`w-1 rounded-full transition-all duration-300 ${isRecording ? 'bg-gradient-to-t from-red-500 to-red-300' : 'bg-gray-200'}`}
                          style={{
                            height: `${base * 3.5}px`,
                            animation: isRecording ? `pulse 0.9s ease-in-out ${delay}ms infinite` : 'none',
                          }}
                        />
                      ))}
                    </div>
                    <div className={`text-3xl font-mono mb-6 tracking-wider ${isRecording ? 'text-red-600' : 'text-gray-700'}`}>
                      {formatTime(recordingSeconds)}
                    </div>
                    {!isRecording ? (
                      <button onClick={handleStartRecording}
                        className="flex items-center gap-2.5 bg-red-600 hover:bg-red-700 text-white font-bold px-7 py-3.5 rounded-full shadow-lg shadow-red-200 transition-all hover:scale-105">
                        <Mic size={20} /> Start Recording
                      </button>
                    ) : (
                      <button onClick={handleStopRecording}
                        className="flex items-center gap-2.5 bg-gray-800 hover:bg-gray-900 text-white font-bold px-7 py-3.5 rounded-full shadow-lg transition-all">
                        <span className="relative flex h-3 w-3">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
                          <Square size={12} className="relative" fill="white" />
                        </span>
                        Stop &amp; Upload
                      </button>
                    )}
                    <p className="mt-5 text-xs text-gray-400">Powered by Whisper STT</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ════ PROCESSING ════ */}
          {step === 'processing' && (
            <div className="flex justify-center pt-6">
              <div className="bg-white rounded-2xl shadow-lg border border-gray-100 w-full max-w-lg p-8">
                <div className="text-center mb-7">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center mx-auto mb-4 shadow-lg shadow-indigo-200">
                    <Loader2 size={28} className="text-white animate-spin" />
                  </div>
                  <h2 className="text-xl font-bold text-gray-800 mb-1">AI Agent Working</h2>
                  <p className="text-gray-400 text-sm">Usually takes 1–3 minutes depending on length.</p>
                </div>

                <div className="space-y-2.5">
                  {STAGES.map((stage, i) => {
                    const current = stageIndex(processStatus);
                    const isDone = i < current, isActive = i === current;
                    return (
                      <div key={stage.key} className={`flex items-center gap-3.5 p-3 rounded-xl transition-all ${
                        isActive ? 'bg-indigo-50 border border-indigo-200' : isDone ? 'bg-emerald-50' : 'opacity-40'}`}>
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          isDone ? 'bg-emerald-500 text-white' : isActive ? 'bg-indigo-600 text-white' : 'bg-gray-200 text-gray-400'}`}>
                          {isDone ? <Check size={17} /> : <stage.Icon size={17} className={isActive ? 'animate-pulse' : ''} />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={`text-sm font-semibold ${isDone ? 'text-emerald-700' : isActive ? 'text-indigo-800' : 'text-gray-400'}`}>
                            {stage.label}
                          </p>
                          <p className="text-xs text-gray-400 truncate">{stage.sub}</p>
                          {isActive && (
                            <div className="mt-1.5 w-full bg-indigo-100 rounded-full h-1 overflow-hidden">
                              <div className="h-full bg-indigo-500 rounded-full animate-pulse" style={{ width: '65%' }} />
                            </div>
                          )}
                        </div>
                        {isDone && <Check size={15} className="text-emerald-500 shrink-0" />}
                      </div>
                    );
                  })}
                </div>
                <p className="mt-6 text-xs text-gray-400 text-center">You'll be notified when the draft is ready.</p>
              </div>
            </div>
          )}

          {/* ════ REVIEW ════ */}
          {step === 'review' && draft && (
            <DraftReview
              draft={draft}
              expandedEpics={expandedEpics}
              setExpandedEpics={setExpandedEpics}
              approving={approving}
              approveError={approveError}
              onApprove={handleApprove}
            />
          )}
        </div>
      </div>
    </div>
  );
};

// ── Editable inline field ─────────────────────────────────────────────────────
const InlineField = ({ label, value, onChange, multiline = false, type = 'text', className = '' }) => (
  <div className="mb-2">
    <label className="block text-[10px] font-bold text-gray-400 uppercase mb-0.5">{label}</label>
    {multiline ? (
      <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={2}
        className={`w-full text-sm border border-indigo-300 rounded-lg px-2 py-1.5 outline-none focus:ring-1 focus:ring-indigo-400 resize-none ${className}`} />
    ) : (
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)}
        className={`w-full text-sm border border-indigo-300 rounded-lg px-2 py-1.5 outline-none focus:ring-1 focus:ring-indigo-400 ${className}`} />
    )}
  </div>
);

// ── Draft Review (editable for PM) ────────────────────────────────────────────
const DraftReview = ({ draft, expandedEpics, setExpandedEpics, approving, approveError, onApprove }) => {
  const [localDraft, setLocalDraft] = useState(() => deepClone(draft));
  const [isDirty, setIsDirty]   = useState(false);
  const [saving, setSaving]     = useState(false);
  const [savedAt, setSavedAt]   = useState(null);
  const [editingKey, setEditingKey] = useState(null);

  // Re-seed when a different draft arrives
  useEffect(() => {
    setLocalDraft(deepClone(draft));
    setIsDirty(false); setSavedAt(null); setEditingKey(null);
  }, [draft?._id]);

  const epics = localDraft.backlog?.epics ?? [];
  const totalStories = epics.reduce((s, e) => s + (e.user_stories?.length ?? 0), 0);
  const totalTasks = epics.reduce((s, e) => s + (e.user_stories ?? []).reduce((t, st) => t + (st.tasks?.length ?? 0), 0), 0);
  const toggleEpic = (i) => setExpandedEpics((prev) => ({ ...prev, [i]: !prev[i] }));

  // Direct path edit (keeps focus per-keystroke)
  const setField = (updater) => {
    setLocalDraft((prev) => { const n = deepClone(prev); updater(n.backlog.epics, n); return n; });
    setIsDirty(true);
  };
  // Structural mutation (add/delete) — also exits edit mode
  const mutate = (fn) => { setField((e) => fn(e)); setEditingKey(null); };

  const deleteEpic  = (ei) => mutate((e) => e.splice(ei, 1));
  const addStory    = (ei) => mutate((e) => { e[ei].user_stories = [...(e[ei].user_stories ?? []), emptyStory()]; });
  const deleteStory = (ei, si) => mutate((e) => e[ei].user_stories.splice(si, 1));
  const addTask     = (ei, si) => mutate((e) => { e[ei].user_stories[si].tasks = [...(e[ei].user_stories[si].tasks ?? []), emptyTask()]; });
  const deleteTask  = (ei, si, ti) => mutate((e) => e[ei].user_stories[si].tasks.splice(ti, 1));
  const addEpic     = () => {
    mutate((e) => e.push({ title: 'New Epic', description: '', priority: 'Medium', user_stories: [emptyStory()] }));
    setExpandedEpics((p) => ({ ...p, [epics.length]: true }));
  };

  const handleSave = async () => {
    if (!localDraft._id) return;
    setSaving(true);
    try {
      await meetingApi.updateDraft(localDraft._id, {
        backlog: localDraft.backlog,
        action_items: localDraft.action_items,
        risks: localDraft.risks,
      });
      setIsDirty(false); setSavedAt(new Date());
      toast.success('Draft saved.');
    } catch { /* error toasted globally */ }
    finally { setSaving(false); }
  };
  const handleDiscard = () => { setLocalDraft(deepClone(draft)); setIsDirty(false); setEditingKey(null); };

  // Save edits (if any) before committing to the sprint board
  const handleApproveClick = async () => {
    if (isDirty) await handleSave();
    onApprove();
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-500">
            <Sparkles size={22} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-gray-800">Draft Backlog Ready</h2>
            <div className="flex items-center gap-3 mt-0.5 text-xs text-gray-500">
              <span className="flex items-center gap-1"><Layers size={12} className="text-indigo-400" /> {epics.length} Epics</span>
              <span className="flex items-center gap-1"><BookOpen size={12} className="text-purple-400" /> {totalStories} Stories</span>
              <span className="flex items-center gap-1"><CheckSquare size={12} className="text-blue-400" /> {totalTasks} Tasks</span>
            </div>
            <p className="text-[11px] text-indigo-500 mt-1">Click any pencil to edit. Save to keep changes — they persist across refreshes.</p>
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          {approveError && <p className="text-xs text-red-600">{approveError}</p>}
          <button onClick={handleApproveClick} disabled={approving}
            className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-md disabled:opacity-60">
            {approving ? <Loader2 size={17} className="animate-spin" /> : <Check size={17} />}
            {approving ? 'Committing…' : 'Approve & Commit'}
          </button>
          {!isDirty && (
            <button onClick={handleSave} disabled={saving}
              className="flex items-center gap-1.5 px-4 py-1.5 text-sm font-medium text-indigo-600 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 disabled:opacity-50">
              {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
              {saving ? 'Saving…' : savedAt ? 'Save again' : 'Save draft'}
            </button>
          )}
        </div>
      </div>

      {/* Unsaved-changes bar */}
      {isDirty && (
        <div className="sticky top-0 z-10 bg-amber-50 border border-amber-200 rounded-xl px-5 py-3 flex items-center justify-between shadow-sm">
          <p className="text-sm font-medium text-amber-800 flex items-center gap-2"><Pencil size={14} /> Unsaved changes</p>
          <div className="flex gap-2">
            <button onClick={handleDiscard} className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-gray-600 bg-white border border-gray-300 rounded-lg hover:bg-gray-50">
              <RotateCcw size={13} /> Discard
            </button>
            <button onClick={handleSave} disabled={saving} className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg disabled:opacity-60">
              {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />} {saving ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </div>
      )}
      {savedAt && !isDirty && (
        <p className="text-xs text-gray-400 flex items-center gap-1.5">
          <Check size={12} className="text-green-500" /> Last saved {savedAt.toLocaleTimeString()} — this draft persists if you refresh.
        </p>
      )}

      {/* AI Summary */}
      {localDraft.backlog?.summary && (
        <div className="bg-gradient-to-r from-indigo-50 to-purple-50 border border-indigo-100 rounded-2xl p-4 text-sm text-indigo-900">
          <span className="font-bold flex items-center gap-1.5 mb-1"><Sparkles size={14} /> AI Summary</span>
          {localDraft.backlog.summary}
        </div>
      )}

      {/* Epics */}
      <div className="space-y-3">
        {epics.map((epic, ei) => {
          const stories = epic.user_stories ?? [];
          const open = expandedEpics[ei];
          const isEditEpic = editingKey === `epic-${ei}`;
          return (
            <div key={ei} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              {/* Epic header */}
              <div className="flex items-center p-4 gap-3">
                <button onClick={() => toggleEpic(ei)} className="flex-1 flex items-center gap-3 text-left min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-500 text-white flex items-center justify-center text-xs font-bold shrink-0">E{ei + 1}</div>
                  {!isEditEpic ? (
                    <div className="min-w-0">
                      <h3 className="font-bold text-gray-800 truncate">{epic.title || `Epic ${ei + 1}`}</h3>
                      <p className="text-xs text-gray-400 truncate">{stories.length} stories · {epic.description?.slice(0, 60) || 'No description'}</p>
                    </div>
                  ) : (
                    <div className="flex-1" onClick={(e) => e.stopPropagation()}>
                      <InlineField label="Title" value={epic.title || ''} onChange={(v) => setField((e2) => { e2[ei].title = v; })} />
                      <InlineField label="Description" value={epic.description || ''} multiline onChange={(v) => setField((e2) => { e2[ei].description = v; })} />
                      <button onClick={() => setEditingKey(null)} className="text-xs text-indigo-600 font-medium hover:underline">Done</button>
                    </div>
                  )}
                </button>
                <div className="flex items-center gap-1 shrink-0">
                  <button onClick={() => setEditingKey(isEditEpic ? null : `epic-${ei}`)} className="p-1.5 rounded-lg hover:bg-indigo-50 text-indigo-500" title="Edit epic"><Pencil size={14} /></button>
                  <button onClick={() => addStory(ei)} className="p-1.5 rounded-lg hover:bg-green-50 text-green-600" title="Add story"><Plus size={14} /></button>
                  <button onClick={() => deleteEpic(ei)} className="p-1.5 rounded-lg hover:bg-red-50 text-red-400" title="Delete epic"><Trash2 size={14} /></button>
                  {!isEditEpic && (open ? <ChevronDown size={16} className="text-gray-400 ml-1" /> : <ChevronRight size={16} className="text-gray-400 ml-1" />)}
                </div>
              </div>

              {/* Stories */}
              {open && (
                <div className="border-t border-gray-100 divide-y divide-gray-50">
                  {stories.map((story, si) => {
                    const isEditStory = editingKey === `story-${ei}-${si}`;
                    return (
                      <div key={si} className="px-4 py-3.5">
                        {isEditStory ? (
                          <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-3">
                            <InlineField label="User Story" value={story.description || ''} multiline onChange={(v) => setField((e2) => { e2[ei].user_stories[si].description = v; })} />
                            <InlineField label="Acceptance Criteria" value={story.acceptance_criteria || ''} multiline onChange={(v) => setField((e2) => { e2[ei].user_stories[si].acceptance_criteria = v; })} />
                            <InlineField label="Story Points" value={story.story_points ?? 3} type="number" className="w-24" onChange={(v) => setField((e2) => { e2[ei].user_stories[si].story_points = Number(v); })} />
                            <button onClick={() => setEditingKey(null)} className="text-xs text-indigo-600 font-medium hover:underline mt-1">Done</button>
                          </div>
                        ) : (
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <span className="text-[10px] font-mono text-gray-300 mr-2">US-{String(si + 1).padStart(2, '0')}</span>
                              <span className="text-sm font-semibold text-gray-800">{story.description || story.title}</span>
                              {story.acceptance_criteria && (
                                <p className="text-xs text-gray-500 mt-1 bg-slate-50 rounded-lg px-2.5 py-1.5"><span className="font-semibold text-gray-600">AC:</span> {story.acceptance_criteria}</p>
                              )}
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <span className="text-[10px] bg-purple-50 text-purple-600 px-2 py-0.5 rounded-full font-bold">{story.story_points ?? 0} pts</span>
                              <button onClick={() => setEditingKey(`story-${ei}-${si}`)} className="p-1 rounded hover:bg-indigo-50 text-indigo-400" title="Edit story"><Pencil size={12} /></button>
                              <button onClick={() => addTask(ei, si)} className="p-1 rounded hover:bg-green-50 text-green-500" title="Add task"><Plus size={12} /></button>
                              <button onClick={() => deleteStory(ei, si)} className="p-1 rounded hover:bg-red-50 text-red-400" title="Delete story"><Trash2 size={12} /></button>
                            </div>
                          </div>
                        )}

                        {/* Tasks */}
                        {(story.tasks ?? []).length > 0 && (
                          <div className="ml-5 mt-2 space-y-1">
                            {story.tasks.map((task, ti) => {
                              const isEditTask = editingKey === `task-${ei}-${si}-${ti}`;
                              return (
                                <div key={ti} className={`flex items-center gap-2 text-sm ${isEditTask ? 'bg-gray-50 border border-gray-200 rounded-lg p-2' : ''}`}>
                                  {isEditTask ? (
                                    <div className="flex-1 flex gap-2 flex-wrap">
                                      <input value={task.title} onChange={(e) => setField((e2) => { e2[ei].user_stories[si].tasks[ti].title = e.target.value; })}
                                        className="flex-1 min-w-0 text-sm border border-indigo-300 rounded px-2 py-1 outline-none focus:ring-1 focus:ring-indigo-400" placeholder="Task title" />
                                      <input type="number" value={task.estimated_hours ?? 2} onChange={(e) => setField((e2) => { e2[ei].user_stories[si].tasks[ti].estimated_hours = Number(e.target.value); })}
                                        className="w-16 text-sm border border-indigo-300 rounded px-2 py-1 outline-none focus:ring-1 focus:ring-indigo-400" />
                                      <button onClick={() => setEditingKey(null)} className="text-xs text-indigo-600 font-medium hover:underline">Done</button>
                                    </div>
                                  ) : (
                                    <>
                                      <CheckSquare size={12} className="text-gray-300 shrink-0" />
                                      <span className="flex-1 text-gray-600">{task.title}</span>
                                      {task.estimated_hours != null && <span className="text-[11px] text-gray-400">{task.estimated_hours}h</span>}
                                      <button onClick={() => setEditingKey(`task-${ei}-${si}-${ti}`)} className="p-0.5 rounded hover:bg-indigo-50 text-indigo-300 hover:text-indigo-500" title="Edit task"><Pencil size={11} /></button>
                                      <button onClick={() => deleteTask(ei, si, ti)} className="p-0.5 rounded hover:bg-red-50 text-red-300 hover:text-red-500" title="Delete task"><Trash2 size={11} /></button>
                                    </>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        {/* Add epic */}
        <button onClick={addEpic}
          className="w-full py-3 border-2 border-dashed border-gray-300 hover:border-indigo-400 hover:bg-indigo-50 rounded-xl text-sm font-medium text-gray-500 hover:text-indigo-600 transition-colors flex items-center justify-center gap-2">
          <Plus size={16} /> Add Epic
        </button>
      </div>

      {/* Bottom approve */}
      <div className="flex justify-end pt-2 pb-8">
        <button onClick={handleApproveClick} disabled={approving}
          className="flex items-center gap-2 px-7 py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-lg shadow-indigo-200 disabled:opacity-60">
          {approving ? 'Committing…' : 'Approve & Commit to Sprint Board'} <ArrowRight size={18} />
        </button>
      </div>
    </div>
  );
};

export default HomeMeetingWorkspace;
