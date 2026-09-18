import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  FileText, UploadCloud, Check, Loader2, ChevronDown, ChevronRight,
  Layers, BookOpen, CheckSquare, AlertTriangle, ArrowRight,
  Pencil, Trash2, Plus, Save, X, RotateCcw,
} from 'lucide-react';
import Sidebar from './Sidebar';
import { useProject } from '../context/ProjectContext';
import * as meetingApi from '../api/meetingApi';

const STAGES = [
  { label: 'Document Sanitization',    sub: 'Cleaning text & extracting structure' },
  { label: 'Semantic Chunking',        sub: 'Splitting into NLP processing chunks' },
  { label: 'LLM Requirement Parsing',  sub: 'Extracting functional & non-functional requirements' },
  { label: 'Backlog Generation',       sub: 'Building epics, stories & tasks' },
];
const activeStage = (status) => ({
  uploading: 0, pending: 0, processing: 1, transcribed: 1,
  extracting: 2, extracted: 4, approved: 4,
}[status] ?? 0);

const deepClone = (obj) => JSON.parse(JSON.stringify(obj));

const emptyTask  = () => ({ title: 'New task', estimated_hours: 2, dependencies: [] });
const emptyStory = () => ({ description: 'As a user, I want …', acceptance_criteria: '', story_points: 3, priority: 'Medium', tasks: [emptyTask()] });

// ── Inline editable field ─────────────────────────────────────────────────────
const InlineField = ({ label, value, onChange, multiline = false, type = 'text', className = '' }) => (
  <div className="mb-2">
    <label className="block text-[10px] font-bold text-gray-400 uppercase mb-0.5">{label}</label>
    {multiline ? (
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={2}
        className={`w-full text-sm border border-indigo-300 rounded-lg px-2 py-1.5 outline-none focus:ring-1 focus:ring-indigo-400 resize-none ${className}`}
      />
    ) : (
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full text-sm border border-indigo-300 rounded-lg px-2 py-1.5 outline-none focus:ring-1 focus:ring-indigo-400 ${className}`}
      />
    )}
  </div>
);

const HomeDocumentParser = ({ onNavigate }) => {
  const { activeProject } = useProject();

  const [step, setStep]             = useState('upload');
  const [checking, setChecking]     = useState(true); // loading existing draft on mount
  const [status, setStatus]         = useState('uploading');
  const [jobId, setJobId]           = useState(null);
  const [draft, setDraft]           = useState(null);
  const [localDraft, setLocalDraft] = useState(null);
  const [isDirty, setIsDirty]       = useState(false);
  const [saving, setSaving]         = useState(false);
  const [saveMsg, setSaveMsg]       = useState('');
  const [savedAt, setSavedAt]       = useState(null);
  const [deleting, setDeleting]     = useState(false);
  const [fileName, setFileName]     = useState('');
  const [error, setError]           = useState('');
  const [busy, setBusy]             = useState(false);
  const [approving, setApproving]   = useState(false);
  const [expanded, setExpanded]     = useState({});
  const [editingKey, setEditingKey] = useState(null);
  const fileRef = useRef();

  useEffect(() => { if (!activeProject?.id) onNavigate('dashboard'); }, [activeProject?.id, onNavigate]);

  // ── On mount: restore any existing extracted/approved draft ───────────────
  useEffect(() => {
    if (!activeProject?.id) { setChecking(false); return; }
    setChecking(true);

    meetingApi.listMeetings(activeProject.id)
      .then(async ({ data }) => {
        const meetings = data.data ?? [];

        // Find the most recent document meeting.
        // source_name is set by the uploadDocument controller (now persisted in schema).
        // draft_id is set by the planning agent when the backlog is extracted.
        // We require source_name to distinguish document uploads from audio meetings.
        const existing = meetings.find((m) =>
          m.source_name && (m.draft_id || m.status === 'approved') &&
          ['extracted', 'approved'].includes(m.status)
        );

        if (!existing) return; // no saved document draft → stay on upload

        setFileName(existing.source_name || '');
        setJobId(existing.job_id);

        // Approved meetings don't need the draft content — just show the confirmation.
        if (existing.status === 'approved') {
          setStep('approved');
          return;
        }

        // For extracted drafts, load via draft_id (direct, no conditional backend logic).
        // Fallback: getMeetingStatus if draft_id isn't in the listing response.
        const draftId = existing.draft_id;
        if (draftId) {
          const { data: dr } = await meetingApi.getDraft(draftId);
          const db = dr.data ?? dr;
          if (db?.backlog) {
            setDraft(db);
            const ex = {};
            (db.backlog?.epics ?? []).forEach((_, i) => { ex[i] = true; });
            setExpanded(ex);
            setStep('review');
          }
        } else {
          // draft_id not in listing — fall back to status endpoint
          const { data: sd } = await meetingApi.getMeetingStatus(activeProject.id, existing.job_id);
          const db = sd.data?.draft_backlog;
          if (db?.backlog) {
            setDraft(db);
            const ex = {};
            (db.backlog?.epics ?? []).forEach((_, i) => { ex[i] = true; });
            setExpanded(ex);
            setStep('review');
          }
        }
      })
      .catch(() => { /* leave on upload step */ })
      .finally(() => setChecking(false));
  }, [activeProject?.id]);

  // Sync localDraft from server draft
  useEffect(() => {
    if (draft) {
      setLocalDraft(deepClone(draft));
      setIsDirty(false);
    }
  }, [draft]);

  // ── Poll ─────────────────────────────────────────────────────────────────
  // Only poll when we're in processing step (i.e. just uploaded, not restored)
  useEffect(() => {
    if (!jobId || !activeProject?.id || step !== 'processing') return;
    const interval = setInterval(async () => {
      try {
        const { data } = await meetingApi.getMeetingStatus(activeProject.id, jobId);
        const { status: s, draft_backlog } = data.data;
        setStatus(s);
        if (s === 'failed') {
          clearInterval(interval);
          setError('The AI could not extract requirements from this document. Try a clearer requirements file.');
          setStep('upload');
          return;
        }
        if (s === 'extracted' || s === 'approved') {
          clearInterval(interval);
          if (draft_backlog) {
            setDraft(draft_backlog);
            const ex = {};
            (draft_backlog.backlog?.epics ?? []).forEach((_, i) => { ex[i] = true; });
            setExpanded(ex);
          }
          setStep('review');
        }
      } catch { clearInterval(interval); }
    }, 3000);
    return () => clearInterval(interval);
  }, [jobId, activeProject?.id]);

  // ── Upload ────────────────────────────────────────────────────────────────
  const handleUpload = useCallback(async (file) => {
    if (!activeProject?.id || !file) return;
    setError(''); setBusy(true); setFileName(file.name);
    const form = new FormData();
    form.append('document', file);
    try {
      const { data } = await meetingApi.uploadDocument(activeProject.id, form);
      setJobId(data.data.job_id);
      setStatus('pending');
      setStep('processing');
    } catch (err) {
      setError(err.response?.data?.message || 'Upload failed. Please try again.');
    } finally { setBusy(false); }
  }, [activeProject?.id]);

  const onFileChange = (e) => { const f = e.target.files?.[0]; if (f) handleUpload(f); e.target.value = ''; };
  const onDrop       = (e) => { e.preventDefault(); const f = e.dataTransfer.files?.[0]; if (f) handleUpload(f); };

  // ── Draft mutation helpers ────────────────────────────────────────────────
  const mutate = (fn) => {
    setLocalDraft((prev) => {
      const next = deepClone(prev);
      fn(next.backlog.epics);
      return next;
    });
    setIsDirty(true);
    setEditingKey(null);
  };

  const deleteEpic  = (ei) => mutate((e) => e.splice(ei, 1));
  const addStory    = (ei) => mutate((e) => { e[ei].user_stories = [...(e[ei].user_stories ?? []), emptyStory()]; });
  const deleteStory = (ei, si) => mutate((e) => e[ei].user_stories.splice(si, 1));
  const addTask     = (ei, si) => mutate((e) => { e[ei].user_stories[si].tasks = [...(e[ei].user_stories[si].tasks ?? []), emptyTask()]; });
  const deleteTask  = (ei, si, ti) => mutate((e) => e[ei].user_stories[si].tasks.splice(ti, 1));

  // ── Save edits to backend ─────────────────────────────────────────────────
  const handleSave = async () => {
    if (!localDraft?._id) return;
    setSaving(true); setSaveMsg('');
    try {
      await meetingApi.updateDraft(localDraft._id, {
        backlog:      localDraft.backlog,
        action_items: localDraft.action_items,
        risks:        localDraft.risks,
      });
      setDraft(deepClone(localDraft));
      setIsDirty(false);
      setSavedAt(new Date());
      setSaveMsg('Saved');
      setTimeout(() => setSaveMsg(''), 2500);
    } catch (err) {
      setSaveMsg(err.response?.data?.message || 'Save failed.');
    } finally { setSaving(false); }
  };

  const handleDiscard = () => { setLocalDraft(deepClone(draft)); setIsDirty(false); setEditingKey(null); };

  // ── Delete draft & reset to upload ───────────────────────────────────────
  const handleDelete = async () => {
    if (!window.confirm('Delete this draft? You will be able to upload a new document.')) return;
    setDeleting(true);
    try {
      if (draft?._id) await meetingApi.deleteDraft(draft._id);
    } catch { /* ignore — reset UI regardless */ }
    setDraft(null); setLocalDraft(null); setJobId(null);
    setStep('upload'); setIsDirty(false); setSavedAt(null);
    setFileName(''); setError(''); setDeleting(false);
  };

  // ── Approve ───────────────────────────────────────────────────────────────
  const handleApprove = async () => {
    if (isDirty) { await handleSave(); }
    if (!draft?._id) return;
    setApproving(true);
    try {
      await meetingApi.approveDraft(draft._id);
      onNavigate('planning');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to commit backlog.');
      setApproving(false);
    }
  };

  const epics        = localDraft?.backlog?.epics ?? [];
  const totalStories = epics.reduce((s, e) => s + (e.user_stories?.length ?? 0), 0);
  const totalTasks   = epics.reduce((s, e) => s + (e.user_stories ?? []).reduce((t, st) => t + (st.tasks?.length ?? 0), 0), 0);
  const current      = activeStage(status);

  // Show spinner while checking for existing draft on mount
  if (checking) {
    return (
      <div className="flex min-h-screen bg-gray-50 font-sans">
        <Sidebar activePage="home-meetings" onNavigate={onNavigate} />
        <div className="flex-1 ml-64 flex items-center justify-center">
          <Loader2 size={28} className="animate-spin text-indigo-500" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-gray-50 font-sans">
      <Sidebar activePage="home-meetings" onNavigate={onNavigate} />
      <div className="flex-1 ml-64 flex flex-col">

        {/* Header */}
        <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold text-gray-800">Document Parser</h1>
            {step === 'review' && fileName && (
              <span className="text-sm text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full truncate max-w-xs">{fileName}</span>
            )}
          </div>
          <div className="flex items-center gap-3">
            {/* Delete button — visible whenever a saved draft exists */}
            {(step === 'review' || step === 'approved') && (
              <button onClick={handleDelete} disabled={deleting}
                className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-red-600 bg-white border border-red-200 rounded-lg hover:bg-red-50 disabled:opacity-50">
                {deleting ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                Delete &amp; Upload New
              </button>
            )}
            {/* Step indicators (only during upload/processing) */}
            {(step === 'upload' || step === 'processing') && (
              <div className="flex items-center gap-2">
                {['upload', 'processing', 'review'].map((s, i) => (
                  <div key={s} className="flex items-center gap-2">
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold border-2 ${
                      step === s ? 'bg-indigo-600 border-indigo-600 text-white'
                      : ['upload','processing','review'].indexOf(step) > i ? 'bg-green-500 border-green-500 text-white'
                      : 'border-gray-300 text-gray-400'}`}>
                      {['upload','processing','review'].indexOf(step) > i ? <Check size={12} /> : i + 1}
                    </div>
                    {i < 2 && <div className={`w-8 h-0.5 ${['upload','processing','review'].indexOf(step) > i ? 'bg-green-400' : 'bg-gray-200'}`} />}
                  </div>
                ))}
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 max-w-4xl w-full mx-auto p-8">

          {/* APPROVED — backlog already committed to planning */}
          {step === 'approved' && (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="w-20 h-20 rounded-2xl bg-green-100 text-green-600 flex items-center justify-center mb-5">
                <Check size={40} />
              </div>
              <h2 className="text-2xl font-bold text-gray-800 mb-2">Backlog Committed</h2>
              <p className="text-gray-500 max-w-md mb-2">
                <span className="font-medium">{fileName}</span> has been processed and approved into the sprint board.
              </p>
              <p className="text-sm text-gray-400 mb-8">
                To upload a new document, delete this draft first using the button in the top-right.
              </p>
              <button onClick={() => onNavigate('planning')}
                className="flex items-center gap-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-md">
                Open Planning Board <ArrowRight size={18} />
              </button>
            </div>
          )}

          {/* UPLOAD */}
          {step === 'upload' && (
            <>
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-gray-800">Upload a Requirements Document</h2>
                <p className="text-gray-500 mt-1">The AI reads your SRS/requirements file and drafts epics, user stories, and tasks — ready for your sprint board.</p>
              </div>
              {error && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-3 mb-4">{error}</p>}
              <input ref={fileRef} type="file" accept=".txt,.md,.docx,.pdf" className="hidden" onChange={onFileChange} />
              <div
                onClick={() => !busy && fileRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={onDrop}
                className="border-2 border-dashed border-gray-300 hover:border-indigo-500 hover:bg-indigo-50 transition-all rounded-2xl flex flex-col items-center justify-center p-16 text-center cursor-pointer group"
              >
                <div className="w-16 h-16 rounded-2xl bg-indigo-100 flex items-center justify-center text-indigo-600 mb-4 group-hover:scale-105 transition-transform">
                  {busy ? <Loader2 size={32} className="animate-spin" /> : <UploadCloud size={32} />}
                </div>
                <p className="text-lg font-semibold text-gray-700 mb-1">{busy ? 'Uploading…' : 'Drop your document here, or click to browse'}</p>
                <p className="text-sm text-gray-500">Supports .docx, .pdf, .txt, .md — up to 15 MB</p>
              </div>
            </>
          )}

          {/* PROCESSING */}
          {step === 'processing' && (
            <div className="flex flex-col items-center pt-6">
              <div className="bg-white rounded-2xl shadow-lg border border-gray-200 w-full max-w-xl p-8">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center text-blue-600 shrink-0">
                    <FileText size={24} />
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-gray-800 truncate">{fileName}</p>
                    <p className="text-sm text-gray-500">AI extraction in progress…</p>
                  </div>
                </div>
                <div className="space-y-3">
                  {STAGES.map((stage, i) => {
                    const done = i < current, active = i === current;
                    return (
                      <div key={i} className={`flex items-center gap-4 p-3 rounded-xl transition-all ${active ? 'bg-indigo-50 border border-indigo-200' : done ? 'bg-green-50' : 'opacity-40'}`}>
                        <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${done ? 'bg-green-500 text-white' : active ? 'bg-indigo-600 text-white' : 'bg-gray-200 text-gray-400'}`}>
                          {done ? <Check size={18} /> : active ? <Loader2 size={18} className="animate-spin" /> : i + 1}
                        </div>
                        <div className="flex-1">
                          <p className={`text-sm font-semibold ${done ? 'text-green-700 line-through' : active ? 'text-indigo-800' : 'text-gray-400'}`}>{stage.label}</p>
                          <p className="text-xs text-gray-400">{stage.sub}</p>
                        </div>
                        {done && <span className="text-xs text-green-600 font-bold">Done</span>}
                      </div>
                    );
                  })}
                </div>
                <p className="mt-6 text-xs text-gray-400 text-center">This can take up to a minute — the Planning Agent is reading every requirement.</p>
              </div>
            </div>
          )}

          {/* REVIEW */}
          {step === 'review' && localDraft && (
            <div className="space-y-6">

              {/* Sticky save bar */}
              {isDirty && (
                <div className="sticky top-0 z-10 bg-amber-50 border border-amber-200 rounded-xl px-5 py-3 flex items-center justify-between shadow-sm">
                  <p className="text-sm font-medium text-amber-800 flex items-center gap-2">
                    <Pencil size={14} /> Unsaved changes
                  </p>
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
              {saveMsg && !isDirty && (
                <div className={`text-sm px-4 py-2 rounded-lg flex items-center gap-2 ${saveMsg === 'Saved' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
                  {saveMsg === 'Saved' && <Check size={14} />} {saveMsg}
                </div>
              )}
              {savedAt && !isDirty && !saveMsg && (
                <p className="text-xs text-gray-400 flex items-center gap-1.5">
                  <Check size={12} className="text-green-500" />
                  Last saved {savedAt.toLocaleTimeString()} — this draft will be here after refresh.
                </p>
              )}

              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold text-gray-800">Review &amp; Edit Generated Backlog</h2>
                  <p className="text-gray-500 mt-1">
                    {epics.length} Epics · {totalStories} Stories · {totalTasks} Tasks
                    {fileName && <> · from <span className="font-medium">{fileName}</span></>}.
                  </p>
                  <p className="text-xs text-indigo-600 mt-0.5">Click any pencil icon to edit. Save your changes — the draft persists across refreshes.</p>
                </div>
                <div className="flex flex-col items-end gap-2 shrink-0">
                  <button onClick={handleApprove} disabled={approving}
                    className="flex items-center gap-2 px-5 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-md disabled:opacity-60">
                    <Check size={18} /> {approving ? 'Committing…' : 'Approve & Send to Planning'}
                  </button>
                  {!isDirty && (
                    <button onClick={handleSave} disabled={saving}
                      className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-indigo-600 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 disabled:opacity-50">
                      {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
                      {saving ? 'Saving…' : savedAt ? 'Save again' : 'Save draft'}
                    </button>
                  )}
                </div>
              </div>

              {error && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-3">{error}</p>}

              {localDraft.backlog?.summary && (
                <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 text-sm text-indigo-900">
                  <span className="font-semibold">AI Summary: </span>{localDraft.backlog.summary}
                </div>
              )}

              {/* Epics */}
              <div className="space-y-4">
                {epics.map((epic, ei) => {
                  const stories    = epic.user_stories ?? [];
                  const epicKey    = `epic-${ei}`;
                  const isEditEpic = editingKey === epicKey;

                  return (
                    <div key={ei} className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                      {/* Epic header */}
                      <div className="flex items-center p-4 gap-3">
                        <button onClick={() => setExpanded((p) => ({ ...p, [ei]: !p[ei] }))}
                          className="flex-1 flex items-center gap-3 text-left min-w-0">
                          <div className="w-9 h-9 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                            <Layers size={18} />
                          </div>
                          {!isEditEpic ? (
                            <div className="min-w-0">
                              <h3 className="font-bold text-gray-800">{epic.title || `Epic ${ei + 1}`}</h3>
                              <p className="text-xs text-gray-500">{stories.length} stories · {epic.description?.slice(0, 80) || 'No description'}</p>
                            </div>
                          ) : (
                            <div className="flex-1" onClick={(e) => e.stopPropagation()}>
                              <InlineField label="Title" value={epic.title || ''} onChange={(v) => { const next = deepClone(localDraft); next.backlog.epics[ei].title = v; setLocalDraft(next); setIsDirty(true); }} />
                              <InlineField label="Description" value={epic.description || ''} multiline onChange={(v) => { const next = deepClone(localDraft); next.backlog.epics[ei].description = v; setLocalDraft(next); setIsDirty(true); }} />
                              <button onClick={() => setEditingKey(null)} className="text-xs text-indigo-600 font-medium hover:underline">Done</button>
                            </div>
                          )}
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <button onClick={() => setEditingKey(isEditEpic ? null : epicKey)}
                            className="p-1.5 rounded-lg hover:bg-indigo-50 text-indigo-500" title="Edit epic">
                            <Pencil size={14} />
                          </button>
                          <button onClick={() => addStory(ei)}
                            className="p-1.5 rounded-lg hover:bg-green-50 text-green-600" title="Add story">
                            <Plus size={14} />
                          </button>
                          <button onClick={() => deleteEpic(ei)}
                            className="p-1.5 rounded-lg hover:bg-red-50 text-red-400" title="Delete epic">
                            <Trash2 size={14} />
                          </button>
                          {!isEditEpic && (expanded[ei] ? <ChevronDown size={16} className="text-gray-400 ml-1" /> : <ChevronRight size={16} className="text-gray-400 ml-1" />)}
                        </div>
                      </div>

                      {/* Stories */}
                      {expanded[ei] && (
                        <div className="border-t border-gray-100 divide-y divide-gray-100">
                          {stories.map((story, si) => {
                            const storyKey    = `story-${ei}-${si}`;
                            const isEditStory = editingKey === storyKey;
                            return (
                              <div key={si} className="px-5 py-4">
                                {isEditStory ? (
                                  <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-3">
                                    <InlineField label="User Story" value={story.description || ''} multiline
                                      onChange={(v) => { const n = deepClone(localDraft); n.backlog.epics[ei].user_stories[si].description = v; setLocalDraft(n); setIsDirty(true); }} />
                                    <InlineField label="Acceptance Criteria" value={story.acceptance_criteria || ''} multiline
                                      onChange={(v) => { const n = deepClone(localDraft); n.backlog.epics[ei].user_stories[si].acceptance_criteria = v; setLocalDraft(n); setIsDirty(true); }} />
                                    <InlineField label="Story Points" value={story.story_points ?? 3} type="number"
                                      onChange={(v) => { const n = deepClone(localDraft); n.backlog.epics[ei].user_stories[si].story_points = Number(v); setLocalDraft(n); setIsDirty(true); }} className="w-24" />
                                    <button onClick={() => setEditingKey(null)} className="text-xs text-indigo-600 font-medium hover:underline mt-1">Done</button>
                                  </div>
                                ) : (
                                  <div className="flex items-start gap-2">
                                    <BookOpen size={15} className="text-purple-500 mt-0.5 shrink-0" />
                                    <div className="flex-1 min-w-0">
                                      <p className="text-sm font-semibold text-gray-800">{story.description || story.title || `Story ${si + 1}`}</p>
                                      {story.acceptance_criteria && (
                                        <p className="text-xs text-gray-500 mt-0.5"><span className="font-medium">AC:</span> {story.acceptance_criteria}</p>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                      <span className="text-xs bg-purple-50 text-purple-600 px-2 py-0.5 rounded font-bold">{story.story_points ?? 0} pts</span>
                                      <button onClick={() => setEditingKey(storyKey)} className="p-1 rounded hover:bg-indigo-50 text-indigo-400" title="Edit story"><Pencil size={12} /></button>
                                      <button onClick={() => addTask(ei, si)} className="p-1 rounded hover:bg-green-50 text-green-500" title="Add task"><Plus size={12} /></button>
                                      <button onClick={() => deleteStory(ei, si)} className="p-1 rounded hover:bg-red-50 text-red-400" title="Delete story"><Trash2 size={12} /></button>
                                    </div>
                                  </div>
                                )}

                                {/* Tasks */}
                                {(story.tasks ?? []).length > 0 && (
                                  <div className="ml-6 mt-2 space-y-1.5">
                                    {story.tasks.map((task, ti) => {
                                      const taskKey    = `task-${ei}-${si}-${ti}`;
                                      const isEditTask = editingKey === taskKey;
                                      return (
                                        <div key={ti} className={`flex items-center gap-2 text-sm ${isEditTask ? 'bg-gray-50 border border-gray-200 rounded-lg p-2' : ''}`}>
                                          {isEditTask ? (
                                            <div className="flex-1 flex gap-2 flex-wrap">
                                              <input
                                                value={task.title}
                                                onChange={(e) => { const n = deepClone(localDraft); n.backlog.epics[ei].user_stories[si].tasks[ti].title = e.target.value; setLocalDraft(n); setIsDirty(true); }}
                                                className="flex-1 min-w-0 text-sm border border-indigo-300 rounded px-2 py-1 outline-none focus:ring-1 focus:ring-indigo-400"
                                                placeholder="Task title"
                                              />
                                              <input
                                                type="number"
                                                value={task.estimated_hours ?? 2}
                                                onChange={(e) => { const n = deepClone(localDraft); n.backlog.epics[ei].user_stories[si].tasks[ti].estimated_hours = Number(e.target.value); setLocalDraft(n); setIsDirty(true); }}
                                                className="w-16 text-sm border border-indigo-300 rounded px-2 py-1 outline-none focus:ring-1 focus:ring-indigo-400"
                                                placeholder="hrs"
                                              />
                                              <button onClick={() => setEditingKey(null)} className="text-xs text-indigo-600 font-medium hover:underline">Done</button>
                                            </div>
                                          ) : (
                                            <>
                                              <CheckSquare size={13} className="text-gray-400 shrink-0" />
                                              <span className="flex-1 text-gray-600">{task.title}</span>
                                              {task.estimated_hours != null && <span className="text-xs text-gray-400">{task.estimated_hours}h</span>}
                                              <button onClick={() => setEditingKey(taskKey)} className="p-0.5 rounded hover:bg-indigo-50 text-indigo-300 hover:text-indigo-500" title="Edit task"><Pencil size={11} /></button>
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
                <button
                  onClick={() => {
                    const next = deepClone(localDraft);
                    next.backlog.epics.push({ title: 'New Epic', description: '', priority: 'Medium', user_stories: [emptyStory()] });
                    setLocalDraft(next); setIsDirty(true);
                    setExpanded((p) => ({ ...p, [next.backlog.epics.length - 1]: true }));
                  }}
                  className="w-full py-3 border-2 border-dashed border-gray-300 hover:border-indigo-400 hover:bg-indigo-50 rounded-xl text-sm font-medium text-gray-500 hover:text-indigo-600 transition-colors flex items-center justify-center gap-2"
                >
                  <Plus size={16} /> Add Epic
                </button>
              </div>

              {/* Risks */}
              {(localDraft.risks ?? []).length > 0 && (
                <div className="bg-white rounded-xl border border-gray-200 p-5">
                  <h3 className="text-sm font-bold text-gray-700 uppercase tracking-wider mb-3 flex items-center gap-2">
                    <AlertTriangle size={15} className="text-orange-500" /> Identified Risks
                  </h3>
                  <ul className="space-y-1.5">
                    {localDraft.risks.map((r, i) => (
                      <li key={i} className="text-sm text-gray-600 flex items-start gap-2">
                        <span className="text-orange-400 mt-1">•</span>
                        {typeof r === 'string' ? r : (r.description || r.title || JSON.stringify(r))}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Bottom approve */}
              <div className="flex justify-end pt-2 pb-8">
                <button onClick={handleApprove} disabled={approving}
                  className="flex items-center gap-2 px-8 py-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-lg rounded-xl shadow-lg disabled:opacity-60">
                  {approving ? 'Committing…' : 'Approve & Send to Planning'} <ArrowRight size={20} />
                </button>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default HomeDocumentParser;
