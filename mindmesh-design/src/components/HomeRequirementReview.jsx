import React, { useState, useMemo } from 'react';
import { useProject } from '../context/ProjectContext';
import * as meetingApi from '../api/meetingApi';

// The Planning Agent stores the draft as backlog.epics[].user_stories[].tasks[]
// (see planning-agent/extractor.py). No node carries an id, so items are
// addressed by their position in that tree.
const storyKey = (e, s)    => `s:${e}:${s}`;
const taskKey  = (e, s, t) => `t:${e}:${s}:${t}`;

const flattenStories = (epics = []) =>
  epics.flatMap((epic, epicIdx) =>
    (epic.user_stories || []).map((story, storyIdx) => ({
      key: storyKey(epicIdx, storyIdx),
      epicIdx,
      storyIdx,
      story,
      epicTitle: epic.title,
    }))
  );

const flattenTasks = (epics = []) =>
  epics.flatMap((epic, epicIdx) =>
    (epic.user_stories || []).flatMap((story, storyIdx) =>
      (story.tasks || []).map((task, taskIdx) => ({
        key: taskKey(epicIdx, storyIdx, taskIdx),
        epicIdx,
        storyIdx,
        taskIdx,
        task,
        storyDescription: story.description,
      }))
    )
  );

const HomeRequirementReview = ({ onNavigate }) => {
  const { activeMeeting, updateActiveMeeting } = useProject();
  const [activeTab, setActiveTab]       = useState('stories');
  const [approvingAll, setApprovingAll] = useState(false);
  const [approveError, setApproveError] = useState('');

  // Per-item local edit state, keyed by tree position
  const [editingKey, setEditingKey] = useState(null);
  const [editForm, setEditForm]     = useState({});
  const [savingKey, setSavingKey]   = useState(null);

  const draft   = activeMeeting?.draft_backlog;
  const draftId = draft?._id;
  const backlog = draft?.backlog;

  const epics   = useMemo(() => backlog?.epics || [], [backlog]);
  const stories = useMemo(() => flattenStories(epics), [epics]);
  const tasks   = useMemo(() => flattenTasks(epics), [epics]);

  if (!draft) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-500 mb-4">No draft backlog selected.</p>
          <button onClick={() => onNavigate('home-meetings')} className="text-indigo-600 font-medium hover:underline">
            ← Back to Meetings
          </button>
        </div>
      </div>
    );
  }

  // ── Persist ────────────────────────────────────────────────────────────────
  // There is no per-item endpoint. PUT /draft/:draftId replaces the whole
  // backlog, so an edit is applied locally and the full tree is sent back.
  const persistBacklog = async (nextEpics, key) => {
    setSavingKey(key);
    try {
      const nextBacklog = { ...backlog, epics: nextEpics };
      await meetingApi.updateDraft(draftId, { backlog: nextBacklog });
      updateActiveMeeting((prev) => ({
        ...prev,
        draft_backlog: { ...prev.draft_backlog, backlog: nextBacklog },
      }));
      setEditingKey(null);
      setEditForm({});
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to save. Please try again.');
    } finally {
      setSavingKey(null);
    }
  };

  // ── Edit handlers ──────────────────────────────────────────────────────────
  const startEditStory = (entry) => {
    setEditingKey(entry.key);
    setEditForm({
      description:         entry.story.description || '',
      acceptance_criteria: entry.story.acceptance_criteria || '',
      story_points:        entry.story.story_points ?? 0,
    });
  };

  const startEditTask = (entry) => {
    setEditingKey(entry.key);
    setEditForm({
      title:           entry.task.title || '',
      description:     entry.task.description || '',
      estimated_hours: entry.task.estimated_hours ?? 0,
    });
  };

  const cancelEdit = () => { setEditingKey(null); setEditForm({}); };

  const saveStory = (entry) => {
    const nextEpics = epics.map((epic, ei) =>
      ei !== entry.epicIdx ? epic : {
        ...epic,
        user_stories: (epic.user_stories || []).map((s, si) =>
          si !== entry.storyIdx ? s : {
            ...s,
            description:         editForm.description,
            acceptance_criteria: editForm.acceptance_criteria,
            story_points:        Number(editForm.story_points) || 0,
          }
        ),
      }
    );
    return persistBacklog(nextEpics, entry.key);
  };

  const saveTask = (entry) => {
    const nextEpics = epics.map((epic, ei) =>
      ei !== entry.epicIdx ? epic : {
        ...epic,
        user_stories: (epic.user_stories || []).map((s, si) =>
          si !== entry.storyIdx ? s : {
            ...s,
            tasks: (s.tasks || []).map((t, ti) =>
              ti !== entry.taskIdx ? t : {
                ...t,
                title:           editForm.title,
                description:     editForm.description,
                estimated_hours: Number(editForm.estimated_hours) || 0,
              }
            ),
          }
        ),
      }
    );
    return persistBacklog(nextEpics, entry.key);
  };

  // ── Approve all ────────────────────────────────────────────────────────────
  const handleApproveAll = async () => {
    setApproveError('');
    setApprovingAll(true);
    try {
      await meetingApi.approveDraft(draftId);
      onNavigate('home-overview');
    } catch (err) {
      setApproveError(err.response?.data?.message || 'Approval failed. Please try again.');
    } finally {
      setApprovingAll(false);
    }
  };

  const totalItems = stories.length + tasks.length;

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between shadow-sm sticky top-0 z-10">
        <div className="flex items-center gap-4">
          <button
            onClick={() => onNavigate('home-transcription')}
            className="text-gray-500 hover:text-indigo-600 transition-colors font-medium flex items-center gap-1 text-sm"
          >
            ← Back to Transcript
          </button>
          <div className="h-6 w-px bg-gray-300" />
          <div>
            <h1 className="text-xl font-bold text-gray-800">Draft Backlog Review</h1>
            <p className="text-xs text-gray-500 mt-1">
              {epics.length} Epics · {stories.length} Stories · {tasks.length} Tasks
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-sm font-medium">
            <span className="text-gray-500">Items:</span>
            <span className="text-indigo-600">{totalItems}</span>
          </div>
          {approveError && <span className="text-xs text-red-600">{approveError}</span>}
          <button
            onClick={handleApproveAll}
            disabled={approvingAll || totalItems === 0}
            className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2 rounded-lg font-medium shadow-sm transition-colors flex items-center gap-2 ml-4 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" /></svg>
            {approvingAll ? 'Committing…' : 'Approve & Commit'}
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto p-6 flex flex-col">

        {/* Tabs */}
        <div className="flex items-center justify-between mb-6 border-b border-gray-200 pb-4">
          <div className="flex gap-6">
            <button
              onClick={() => setActiveTab('stories')}
              className={`pb-4 -mb-4 text-sm font-bold border-b-2 transition-colors ${activeTab === 'stories' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
            >
              Epics &amp; Stories ({stories.length})
            </button>
            <button
              onClick={() => setActiveTab('tasks')}
              className={`pb-4 -mb-4 text-sm font-bold border-b-2 transition-colors ${activeTab === 'tasks' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
            >
              Tasks ({tasks.length})
            </button>
          </div>
        </div>

        {/* Stories tab */}
        {activeTab === 'stories' && (
          <div className="space-y-4">
            {stories.length === 0 && (
              <p className="text-gray-500 text-center py-12">No stories found in this draft.</p>
            )}
            {stories.map((entry, idx) => (
              <div key={entry.key} className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 flex gap-6 hover:border-indigo-300 transition-colors">
                {/* Index badge */}
                <div className="w-16 flex flex-col items-center justify-start border-r border-gray-100 pr-4 shrink-0">
                  <span className="text-xs font-bold text-gray-400 mb-1">US</span>
                  <span className="text-lg font-bold text-gray-800">{String(idx + 1).padStart(3, '0')}</span>
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  {editingKey === entry.key ? (
                    /* Inline edit form */
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1">User Story</label>
                        <textarea
                          rows={2}
                          value={editForm.description}
                          onChange={(e) => setEditForm((f) => ({ ...f, description: e.target.value }))}
                          className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:ring-indigo-500 focus:border-indigo-500 outline-none resize-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1">Acceptance Criteria</label>
                        <textarea
                          rows={3}
                          value={editForm.acceptance_criteria}
                          onChange={(e) => setEditForm((f) => ({ ...f, acceptance_criteria: e.target.value }))}
                          className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:ring-indigo-500 focus:border-indigo-500 outline-none resize-none"
                        />
                      </div>
                      <div className="w-32">
                        <label className="block text-xs font-semibold text-gray-600 mb-1">Story Points</label>
                        <input
                          type="number"
                          min={0}
                          value={editForm.story_points}
                          onChange={(e) => setEditForm((f) => ({ ...f, story_points: e.target.value }))}
                          className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                        />
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => saveStory(entry)}
                          disabled={savingKey === entry.key}
                          className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-60"
                        >
                          {savingKey === entry.key ? 'Saving…' : 'Save'}
                        </button>
                        <button onClick={cancelEdit} className="px-4 py-1.5 bg-white border border-gray-300 text-gray-600 text-sm font-semibold rounded-lg hover:bg-gray-50 transition-colors">
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-start justify-between mb-2">
                        <h3 className="text-lg font-bold text-gray-800">
                          {entry.story.description || <span className="text-gray-400 italic">Untitled story</span>}
                        </h3>
                        <span className="px-2.5 py-1 bg-green-100 text-green-700 text-xs font-bold rounded shrink-0 ml-2">
                          {entry.story.story_points ?? 0} pts
                        </span>
                      </div>
                      <p className="text-gray-700 text-sm mb-4 leading-relaxed">
                        {entry.story.acceptance_criteria || <span className="text-gray-400 italic">No acceptance criteria specified.</span>}
                      </p>
                      <div className="flex items-center gap-4 text-xs font-medium text-gray-500">
                        <span className="flex items-center gap-1">
                          <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                          Epic: {entry.epicTitle}
                        </span>
                        <span>{(entry.story.tasks || []).length} tasks</span>
                      </div>
                    </>
                  )}
                </div>

                {/* Action buttons */}
                {editingKey !== entry.key && (
                  <div className="w-32 flex flex-col gap-2 border-l border-gray-100 pl-4 justify-center shrink-0">
                    <button onClick={() => startEditStory(entry)} className="w-full py-1.5 bg-white hover:bg-gray-50 text-gray-700 text-sm font-semibold rounded border border-gray-300 transition-colors">Edit</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Tasks tab */}
        {activeTab === 'tasks' && (
          <div className="space-y-4">
            {tasks.length === 0 && (
              <p className="text-gray-500 text-center py-12">No tasks found in this draft.</p>
            )}
            {tasks.map((entry, idx) => (
              <div key={entry.key} className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 flex gap-6 hover:border-indigo-300 transition-colors">
                <div className="w-16 flex flex-col items-center justify-start border-r border-gray-100 pr-4 shrink-0">
                  <span className="text-xs font-bold text-gray-400 mb-1">TSK</span>
                  <span className="text-lg font-bold text-gray-800">{String(idx + 1).padStart(3, '0')}</span>
                </div>

                <div className="flex-1 min-w-0">
                  {editingKey === entry.key ? (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1">Task Title</label>
                        <input
                          type="text"
                          value={editForm.title}
                          onChange={(e) => setEditForm((f) => ({ ...f, title: e.target.value }))}
                          className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm outline-none focus:ring-indigo-500 focus:border-indigo-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1">Description</label>
                        <textarea
                          rows={2}
                          value={editForm.description}
                          onChange={(e) => setEditForm((f) => ({ ...f, description: e.target.value }))}
                          className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm outline-none focus:ring-indigo-500 focus:border-indigo-500 resize-none"
                        />
                      </div>
                      <div className="w-40">
                        <label className="block text-xs font-semibold text-gray-600 mb-1">Estimated Hours</label>
                        <input
                          type="number"
                          min={0}
                          value={editForm.estimated_hours}
                          onChange={(e) => setEditForm((f) => ({ ...f, estimated_hours: e.target.value }))}
                          className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm outline-none focus:ring-indigo-500 focus:border-indigo-500"
                        />
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => saveTask(entry)} disabled={savingKey === entry.key} className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg disabled:opacity-60">
                          {savingKey === entry.key ? 'Saving…' : 'Save'}
                        </button>
                        <button onClick={cancelEdit} className="px-4 py-1.5 bg-white border border-gray-300 text-gray-600 text-sm font-semibold rounded-lg hover:bg-gray-50">Cancel</button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-start justify-between mb-2">
                        <h3 className="text-lg font-bold text-gray-800">{entry.task.title}</h3>
                        <span className="px-2.5 py-1 bg-blue-100 text-blue-700 text-xs font-bold rounded shrink-0 ml-2">
                          {entry.task.estimated_hours ?? 0}h
                        </span>
                      </div>
                      {entry.task.description && (
                        <p className="text-gray-700 text-sm mb-4 leading-relaxed">{entry.task.description}</p>
                      )}
                      <div className="flex items-center gap-4 text-xs font-medium text-gray-500">
                        <span className="flex items-center gap-1 bg-gray-100 px-2 py-1 rounded truncate max-w-xl">
                          Story: {entry.storyDescription}
                        </span>
                      </div>
                    </>
                  )}
                </div>

                {editingKey !== entry.key && (
                  <div className="w-32 flex flex-col gap-2 border-l border-gray-100 pl-4 justify-center shrink-0">
                    <button onClick={() => startEditTask(entry)} className="w-full py-1.5 bg-white hover:bg-gray-50 text-gray-700 text-sm font-semibold rounded border border-gray-300 transition-colors">Edit</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

      </main>
    </div>
  );
};

export default HomeRequirementReview;
