import React, { useState, useEffect, useRef } from 'react';
import { X, Clock, MessageSquare, Send, Calendar, CheckSquare, Trash2, ChevronDown, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import * as taskApi from '../api/taskApi';

const getInitials = (name = '') =>
  name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2) || '?';

// Stable per-person avatar color (kept local to avoid a circular import with PlanningBoard)
const AVATAR_COLORS = [
  'bg-indigo-100 text-indigo-700', 'bg-blue-100 text-blue-700',
  'bg-purple-100 text-purple-700', 'bg-green-100 text-green-700',
  'bg-orange-100 text-orange-700', 'bg-pink-100 text-pink-700',
  'bg-teal-100 text-teal-700',     'bg-rose-100 text-rose-700',
];
const colorFor = (key = '') =>
  AVATAR_COLORS[[...String(key)].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR_COLORS.length];

const timeAgo = (dateStr) => {
  if (!dateStr) return '';
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1)   return 'Just now';
  if (mins < 60)  return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs  < 24)  return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
};

const PRIORITY_COLORS = {
  high:   'bg-red-100 text-red-700',
  medium: 'bg-orange-100 text-orange-700',
  low:    'bg-gray-100 text-gray-600',
};

const TaskDetailModal = ({ taskId, onClose, onDeleted, members = [], canAssign = false, onUpdated }) => {
  const { user } = useAuth();

  const [task, setTask]         = useState(null);
  const [comments, setComments] = useState([]);
  const [loadingTask, setLoadingTask] = useState(true);
  const [commentText, setCommentText] = useState('');
  const [sendingComment, setSendingComment] = useState(false);
  const [savingStatus, setSavingStatus] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const commentsEndRef = useRef(null);

  // ── Load task + comments ──────────────────────────────────────────────────
  useEffect(() => {
    if (!taskId) return;
    setLoadingTask(true);
    Promise.all([
      taskApi.getTask(taskId),
      taskApi.getComments(taskId),
    ])
      .then(([taskRes, commentsRes]) => {
        setTask(taskRes.data.data ?? taskRes.data);
        setComments(commentsRes.data.data ?? []);
      })
      .catch(() => setError('Failed to load task.'))
      .finally(() => setLoadingTask(false));
  }, [taskId]);

  useEffect(() => {
    commentsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [comments]);

  // ── Status change ─────────────────────────────────────────────────────────
  const handleStatusChange = async (e) => {
    const status = e.target.value;
    const prev = task;
    setTask((p) => ({ ...p, status }));
    setSavingStatus(true);
    try {
      await taskApi.updateTask(taskId, { status });
      onUpdated?.();
    } catch {
      setTask(prev); /* revert; error toasted globally */
    } finally {
      setSavingStatus(false);
    }
  };

  // ── Assignee change (PM only) ─────────────────────────────────────────────
  const handleAssign = async (e) => {
    const userId = e.target.value;
    if (!userId) return;
    const member = members.find((m) => String(m.user_id) === String(userId));
    const prev = task;
    setTask((p) => ({ ...p, assigned_to: userId, assignee_name: member?.name ?? member?.fullName }));
    setAssigning(true);
    try {
      await taskApi.assignTask(taskId, userId);
      onUpdated?.();
    } catch {
      setTask(prev); /* revert; error toasted globally */
    } finally {
      setAssigning(false);
    }
  };

  // ── Send comment ──────────────────────────────────────────────────────────
  const handleSendComment = async () => {
    const text = commentText.trim();
    if (!text) return;
    setSendingComment(true);
    setCommentText('');
    try {
      const { data } = await taskApi.addComment(taskId, text);
      setComments((prev) => [...prev, data.data ?? data]);
    } catch {
      setCommentText(text); /* restore; error toasted globally */
    } finally {
      setSendingComment(false);
    }
  };

  // ── Delete task ───────────────────────────────────────────────────────────
  const handleDelete = async () => {
    if (!window.confirm('Delete this task? This cannot be undone.')) return;
    setDeleting(true);
    try {
      await taskApi.deleteTask(taskId);
      onDeleted?.();
      onClose();
    } catch {
      setDeleting(false); /* error toasted globally */
    }
  };

  const myInitials = getInitials(user?.fullName || user?.name || '');

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-neutral-900/60 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-4xl bg-[#F4F5F7] rounded-xl shadow-2xl overflow-hidden h-[85vh] flex flex-col mx-4">

        {/* HEADER */}
        <div className="px-6 py-4 bg-white border-b border-neutral-200 flex justify-between items-center shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-xs font-mono text-neutral-500">
              {task?.task_id ? `#${String(task.task_id).slice(0,8)}` : '—'}
            </span>
            <span className="text-xs font-medium text-neutral-400">/</span>
            <span className="text-xs font-medium text-neutral-500 truncate max-w-48">{task?.title || '…'}</span>
            {task?.priority && (
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full capitalize ${PRIORITY_COLORS[task.priority] ?? PRIORITY_COLORS.low}`}>
                {task.priority}
              </span>
            )}
          </div>
          <button onClick={onClose} className="p-2 hover:bg-neutral-100 rounded text-neutral-500 shrink-0"><X size={18} /></button>
        </div>

        {/* CONTENT */}
        {loadingTask ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="w-6 h-6 border-2 border-brand-blue border-t-transparent rounded-full animate-spin" />
          </div>
        ) : error && !task ? (
          <div className="flex-1 flex items-center justify-center text-sm text-red-500">{error}</div>
        ) : (
          <div className="flex-1 overflow-hidden flex flex-col md:flex-row">

            {/* LEFT: Description + Activity */}
            <div className="flex-1 p-8 overflow-y-auto bg-white">
              {/* Breadcrumb: Epic › Story */}
              {(task?.epic_title || task?.story_title) && (
                <p className="text-xs text-neutral-400 mb-2 flex items-center gap-1.5 flex-wrap">
                  {task.epic_title && <span className="font-medium text-indigo-500">{task.epic_title}</span>}
                  {task.epic_title && task.story_title && <span>›</span>}
                  {task.story_title && <span className="truncate">{task.story_title}</span>}
                </p>
              )}

              <h1 className="text-2xl font-bold text-neutral-900 mb-6 leading-tight">
                {task?.title || 'Untitled task'}
              </h1>

              {/* Description */}
              <div className="mb-8">
                <h3 className="text-sm font-bold text-neutral-900 mb-3">Description</h3>
                <p className="text-sm text-neutral-600 leading-relaxed whitespace-pre-line">
                  {task?.description?.trim()
                    ? task.description
                    : task?.story_title
                      ? <span className="text-neutral-600">This task implements the user story: <span className="font-medium">“{task.story_title}”</span>.</span>
                      : <span className="italic text-neutral-400">No description provided.</span>}
                </p>

                {/* Acceptance Criteria (from task or parent story) */}
                {(task?.acceptance_criteria || task?.story_acceptance_criteria) && (
                  <div className="mt-4 bg-indigo-50/50 p-4 rounded-lg border border-indigo-100">
                    <h4 className="text-xs font-bold text-indigo-500 uppercase mb-2 flex items-center gap-2">
                      <CheckSquare size={14} /> Acceptance Criteria
                    </h4>
                    <p className="text-sm text-neutral-700 leading-relaxed whitespace-pre-line">
                      {task.acceptance_criteria || task.story_acceptance_criteria}
                    </p>
                  </div>
                )}
              </div>

              {/* Activity */}
              <div className="mt-8 border-t border-neutral-100 pt-6">
                <h3 className="text-sm font-bold text-neutral-900 mb-4 flex items-center gap-2">
                  <MessageSquare size={16} /> Activity &amp; Comments
                </h3>

                <div className="space-y-6">
                  {comments.length === 0 ? (
                    <p className="text-sm text-neutral-400 italic">No comments yet. Be the first!</p>
                  ) : (
                    comments.map((c, i) => {
                      const name = c.author_name ?? c.full_name ?? c.fullName ?? c.name ?? 'Team Member';
                      return (
                        <div key={c._id ?? i} className="flex gap-3">
                          <div className="h-8 w-8 rounded-full bg-purple-100 text-brand-purple flex items-center justify-center text-xs font-bold shrink-0">
                            {getInitials(name)}
                          </div>
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-neutral-900">{name}</span>
                              <span className="text-xs text-neutral-400">{timeAgo(c.created_at ?? c.timestamp)}</span>
                            </div>
                            <p className="text-sm text-neutral-700 bg-neutral-50 p-3 rounded-tr-lg rounded-br-lg rounded-bl-lg border border-neutral-100">
                              {c.content ?? c.text}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={commentsEndRef} />
                </div>

                {/* Comment input */}
                <div className="mt-6 flex gap-3">
                  <div className="h-8 w-8 rounded-full bg-brand-blue text-white flex items-center justify-center text-xs font-bold shrink-0">
                    {myInitials}
                  </div>
                  <div className="flex-1 relative">
                    <textarea
                      rows="2"
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter' && e.ctrlKey) handleSendComment(); }}
                      placeholder="Add a comment… (Ctrl+Enter to send)"
                      className="w-full border border-neutral-200 rounded-lg p-3 text-sm focus:border-brand-blue outline-none resize-none pr-10 shadow-sm"
                    />
                    <button
                      onClick={handleSendComment}
                      disabled={sendingComment || !commentText.trim()}
                      className="absolute bottom-3 right-3 text-neutral-400 hover:text-brand-blue transition-colors disabled:opacity-40"
                    >
                      <Send size={16} />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT: Metadata sidebar */}
            <div className="w-full md:w-80 bg-[#F4F5F7] p-6 border-l border-neutral-200 overflow-y-auto">

              {/* Status */}
              <div className="mb-6">
                <label className="text-xs font-bold text-neutral-500 uppercase block mb-2">
                  Status {savingStatus && <span className="ml-1 text-brand-blue">saving…</span>}
                </label>
                <select
                  value={task?.status || 'backlog'}
                  onChange={handleStatusChange}
                  className="w-full bg-white border border-neutral-300 text-neutral-700 text-sm font-medium py-2 px-3 rounded shadow-sm focus:border-brand-blue outline-none cursor-pointer"
                >
                  <option value="backlog">Backlog</option>
                  <option value="in_progress">In Progress</option>
                  <option value="review">In Review</option>
                  <option value="done">Done</option>
                </select>
              </div>

              {/* Assignee */}
              <div className="mb-6">
                <label className="text-xs font-bold text-neutral-500 uppercase block mb-2">
                  Assignee {assigning && <span className="ml-1 text-brand-blue normal-case font-medium">saving…</span>}
                </label>

                {canAssign ? (
                  <div className="flex items-center gap-2 p-1.5 bg-white border border-neutral-200 rounded shadow-sm focus-within:border-brand-blue">
                    <div className={`h-7 w-7 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                      task?.assignee_name ? colorFor(task.assignee_name) : 'bg-slate-100 text-slate-400'}`}>
                      {task?.assignee_name ? getInitials(task.assignee_name) : <UserPlus size={13} />}
                    </div>
                    <div className="relative flex-1">
                      <select
                        value={task?.assigned_to ?? ''}
                        onChange={handleAssign}
                        disabled={assigning || members.length === 0}
                        className="w-full appearance-none bg-transparent text-sm text-neutral-700 font-medium py-1 pr-6 outline-none cursor-pointer disabled:cursor-not-allowed"
                      >
                        <option value="" disabled>
                          {members.length === 0 ? 'No members' : 'Assign to…'}
                        </option>
                        {members.map((m) => (
                          <option key={m.user_id} value={m.user_id}>
                            {(m.name || m.fullName)}{m.role === 'PM' ? ' (PM)' : ''}
                          </option>
                        ))}
                      </select>
                      <ChevronDown size={14} className="absolute right-1 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none" />
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 p-2 bg-white border border-neutral-200 rounded shadow-sm">
                    <div className={`h-6 w-6 rounded-full flex items-center justify-center text-[10px] font-bold ${
                      task?.assignee_name ? colorFor(task.assignee_name) : 'bg-slate-100 text-slate-400'}`}>
                      {getInitials(task?.assignee_name || '')}
                    </div>
                    <span className="text-sm text-neutral-700">{task?.assignee_name || 'Unassigned'}</span>
                  </div>
                )}
              </div>

              {/* Priority */}
              <div className="mb-6">
                <label className="text-xs font-bold text-neutral-500 uppercase block mb-2">Priority</label>
                <div className="flex items-center gap-2 p-2 bg-white border border-neutral-200 rounded shadow-sm">
                  <div className={`h-2 w-2 rounded-full ${task?.priority === 'high' ? 'bg-red-500' : task?.priority === 'medium' ? 'bg-orange-500' : 'bg-gray-400'}`} />
                  <span className="text-sm text-neutral-700 capitalize">{task?.priority || 'Normal'} Priority</span>
                </div>
              </div>

              {/* Story Points / Hours */}
              <div className="mb-6">
                <label className="text-xs font-bold text-neutral-500 uppercase block mb-2">
                  {task?.story_points != null ? 'Story Points' : 'Est. Hours'}
                </label>
                <div className="flex items-center gap-2 p-2 bg-white border border-neutral-200 rounded shadow-sm">
                  <div className="h-6 w-6 rounded-full bg-neutral-100 text-neutral-600 flex items-center justify-center text-xs font-bold">
                    {task?.story_points ?? task?.estimated_hours ?? '—'}
                  </div>
                  <span className="text-sm text-neutral-500">
                    {task?.story_points != null ? 'Points' : 'Hours'}
                  </span>
                </div>
              </div>

              {/* Dates */}
              <div className="mb-6">
                <label className="text-xs font-bold text-neutral-500 uppercase block mb-2">Dates</label>
                <div className="space-y-3">
                  <div className="text-xs text-neutral-600 flex items-center gap-2">
                    <Calendar size={14} className="text-neutral-400" />
                    Created {task?.created_at ? new Date(task.created_at).toLocaleDateString() : '—'}
                  </div>
                  <div className="text-xs text-neutral-600 flex items-center gap-2">
                    <Clock size={14} className="text-neutral-400" />
                    Updated {timeAgo(task?.updated_at)}
                  </div>
                </div>
              </div>

              <div className="pt-6 border-t border-neutral-200/60 text-center">
                <button
                  onClick={handleDelete}
                  disabled={deleting}
                  className="flex items-center gap-1.5 mx-auto text-xs text-red-600 hover:text-red-700 font-medium hover:underline disabled:opacity-50"
                >
                  <Trash2 size={12} />
                  {deleting ? 'Deleting…' : 'Delete Task'}
                </button>
              </div>

            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default TaskDetailModal;
