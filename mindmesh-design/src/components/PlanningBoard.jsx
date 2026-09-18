import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Plus, Share2, Sparkles, Loader2,
  FolderKanban, Wand2, ChevronLeft, ChevronRight,
  Calendar, Target, GripVertical, Clock,
} from 'lucide-react';
import Sidebar from './Sidebar';
import TaskDetailModal from './TaskDetailModal';
import { useProject } from '../context/ProjectContext';
import { useAuth } from '../context/AuthContext';
import { normalizeMember, normalizeList } from '../lib/normalize';
import { toast } from '../lib/toast';
import * as sprintApi from '../api/sprintApi';
import * as taskApi from '../api/taskApi';
import * as projectApi from '../api/projectApi';

// ── constants ─────────────────────────────────────────────────────────────────
const COLUMNS = [
  { key: 'backlog',     label: 'Backlog',     color: 'text-slate-500',  dot: 'bg-slate-400',   ring: 'border-slate-200',  dropBg: 'bg-slate-50'   },
  { key: 'in_progress', label: 'In Progress', color: 'text-blue-600',   dot: 'bg-blue-400',    ring: 'border-blue-200',   dropBg: 'bg-blue-50'    },
  { key: 'review',      label: 'In Review',   color: 'text-amber-600',  dot: 'bg-amber-400',   ring: 'border-amber-200',  dropBg: 'bg-amber-50'   },
  { key: 'done',        label: 'Done',        color: 'text-emerald-600', dot: 'bg-emerald-400', ring: 'border-emerald-200', dropBg: 'bg-emerald-50' },
];

const PRIORITY = {
  high:   { badge: 'bg-red-100 text-red-600 border-red-200',       bar: 'bg-red-400'    },
  medium: { badge: 'bg-amber-100 text-amber-700 border-amber-200', bar: 'bg-amber-400'  },
  low:    { badge: 'bg-slate-100 text-slate-500 border-slate-200', bar: 'bg-slate-300'  },
};

const AVATAR_PALETTE = [
  'bg-indigo-100 text-indigo-700', 'bg-blue-100 text-blue-700',
  'bg-purple-100 text-purple-700', 'bg-emerald-100 text-emerald-700',
  'bg-orange-100 text-orange-700', 'bg-pink-100 text-pink-700',
  'bg-teal-100 text-teal-700',     'bg-rose-100 text-rose-700',
];
const colorFor = (key = '') =>
  AVATAR_PALETTE[[...String(key)].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR_PALETTE.length];

const getInitials = (name = '') =>
  name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2) || '?';

const tid = (t) => t.task_id ?? t.id;
const sid = (s) => s.sprint_id ?? s.id;
const taskWeight = (t) => t.story_points ?? t.estimated_hours ?? 1;

const fmtDate = (d) => d ? new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '—';

const sprintProgress = (s) => {
  const total = (+s.backlog_count || 0) + (+s.in_progress_count || 0) + (+s.review_count || 0) + (+s.done_count || 0);
  return total > 0 ? Math.round(((+s.done_count || 0) / total) * 100) : 0;
};

// ── Sprint sidebar item ───────────────────────────────────────────────────────
const SprintItem = ({ sprint, active, onClick }) => {
  const pct = sprintProgress(sprint);
  const done = +sprint.done_count || 0;
  const total = (+sprint.backlog_count || 0) + (+sprint.in_progress_count || 0) + (+sprint.review_count || 0) + done;

  return (
    <button onClick={onClick}
      className={`w-full text-left px-3 py-3 rounded-xl border transition-all duration-150 ${
        active
          ? 'bg-indigo-600 border-indigo-500 text-white shadow-md shadow-indigo-200'
          : 'bg-white border-gray-200 text-gray-700 hover:border-indigo-300 hover:bg-indigo-50'
      }`}>
      <div className="flex items-center justify-between mb-2">
        <span className={`text-sm font-bold truncate ${active ? 'text-white' : 'text-gray-800'}`}>
          {sprint.name ?? `Sprint ${String(sid(sprint)).slice(0, 4)}`}
        </span>
        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ml-1 ${
          active ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-500'}`}>
          {pct}%
        </span>
      </div>
      <div className={`w-full h-1 rounded-full mb-1.5 ${active ? 'bg-white/20' : 'bg-gray-100'}`}>
        <div className={`h-full rounded-full transition-all ${active ? 'bg-white' : 'bg-indigo-400'}`}
          style={{ width: `${pct}%` }} />
      </div>
      <p className={`text-[11px] ${active ? 'text-indigo-200' : 'text-gray-400'}`}>
        {done}/{total} tasks · {fmtDate(sprint.start_date)}
      </p>
    </button>
  );
};

// ── Task card ─────────────────────────────────────────────────────────────────
const TaskCard = ({ task, isDragging, onDragStart, onDragEnd, onClick, colKey }) => {
  const p = PRIORITY[task.priority] ?? PRIORITY.low;
  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onClick={onClick}
      className={`group relative bg-white rounded-xl border border-gray-200 p-3.5 cursor-pointer
        shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-150 select-none
        ${colKey === 'done' ? 'opacity-60' : ''}
        ${isDragging ? 'opacity-30 rotate-1 scale-95' : ''}`}
    >
      {/* Priority bar */}
      <div className={`absolute left-0 top-3 bottom-3 w-0.5 rounded-r-full ${p.bar}`} />

      <div className="pl-2">
        {/* Top row: ID + priority */}
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] font-mono text-gray-300">#{String(tid(task)).slice(0, 6)}</span>
          {task.priority && (
            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full border capitalize ${p.badge}`}>
              {task.priority}
            </span>
          )}
        </div>

        {/* Title */}
        <p className={`text-sm font-semibold leading-snug mb-3 ${colKey === 'done' ? 'line-through text-gray-400' : 'text-gray-800'}`}>
          {task.title}
        </p>

        {/* Bottom row: assignee + points */}
        <div className="flex items-center justify-between">
          {task.assignee_name ? (
            <div className={`h-6 w-6 rounded-full text-[10px] flex items-center justify-center font-bold ${colorFor(task.assignee_name)}`}
              title={task.assignee_name}>
              {getInitials(task.assignee_name)}
            </div>
          ) : (
            <div className="h-6 w-6 rounded-full border border-dashed border-gray-200 flex items-center justify-center text-gray-300 text-xs"
              title="Unassigned">+</div>
          )}
          <div className="flex items-center gap-1.5">
            {task.estimated_hours != null && task.story_points == null && (
              <span className="flex items-center gap-0.5 text-[10px] text-gray-400">
                <Clock size={10} /> {task.estimated_hours}h
              </span>
            )}
            {task.story_points != null && (
              <span className="bg-indigo-50 text-indigo-600 text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                {task.story_points}p
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ── Main board ────────────────────────────────────────────────────────────────
const PlanningBoard = ({ onNavigate }) => {
  const { activeProject } = useProject();
  const { user } = useAuth();

  const [sprints, setSprints]           = useState([]);
  const [currentSprintId, setCurrentSprintId] = useState(null);
  const [tasks, setTasks]               = useState([]);
  const [members, setMembers]           = useState([]);
  const [loading, setLoading]           = useState(true);
  const [assigning, setAssigning]       = useState(false);
  const [generating, setGenerating]     = useState(false);
  const [exporting, setExporting]       = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [addingCol, setAddingCol]       = useState(null);
  const [newTitle, setNewTitle]         = useState('');
  const [dragId, setDragId]             = useState(null);
  const [dragOverCol, setDragOverCol]   = useState(null);
  const [sidebarOpen, setSidebarOpen]   = useState(true);

  const sprint = sprints.find((s) => sid(s) === currentSprintId) ?? null;

  // ── Data loading ──────────────────────────────────────────────────────────
  const loadSprints = useCallback(async () => {
    if (!activeProject?.id) return;
    setLoading(true);
    try {
      const { data } = await sprintApi.getSprints(activeProject.id);
      const list = data.data ?? [];
      setSprints(list);
      setCurrentSprintId((prev) =>
        list.some((s) => sid(s) === prev) ? prev : (list[0] ? sid(list[0]) : null)
      );
    } catch { setSprints([]); }
    finally { setLoading(false); }
  }, [activeProject?.id]);

  const loadTasks = useCallback(async (sprintId) => {
    if (!sprintId) { setTasks([]); return; }
    try {
      const { data } = await sprintApi.getSprintTasks(sprintId);
      setTasks(data.data ?? []);
    } catch { setTasks([]); }
  }, []);

  useEffect(() => { loadSprints(); }, [loadSprints]);
  useEffect(() => { loadTasks(currentSprintId); }, [currentSprintId, loadTasks]);

  useEffect(() => {
    if (!activeProject?.id) { setMembers([]); return; }
    projectApi.getProjectMembers(activeProject.id)
      .then(({ data }) => setMembers(normalizeList(data.data, normalizeMember)))
      .catch(() => setMembers([]));
  }, [activeProject?.id]);

  // ── Role & assignment pool ────────────────────────────────────────────────
  const isPM = useMemo(() => {
    const myId = String(user?.id ?? user?.user_id ?? '');
    return members.some((m) => String(m.user_id) === myId && m.role === 'PM');
  }, [members, user]);

  // Auto-assign only ever targets developers — never the PM.
  const assignPool = useMemo(
    () => members.filter((m) => m.role === 'developer'),
    [members],
  );

  // ── Actions ───────────────────────────────────────────────────────────────
  // Note: API errors surface automatically via the global toast (axios interceptor),
  // so handlers only toast for client-side validation / success.
  const handleGeneratePlan = async () => {
    setGenerating(true);
    try { await projectApi.generatePlan(activeProject.id); await loadSprints(); toast.success('Sprint plan generated.'); }
    catch { /* toasted globally */ }
    finally { setGenerating(false); }
  };

  const moveTask = async (taskId, status) => {
    const task = tasks.find((t) => tid(t) === taskId);
    if (!task || task.status === status) return;
    const prev = tasks;
    setTasks((ts) => ts.map((t) => (tid(t) === taskId ? { ...t, status } : t)));
    try { await taskApi.updateTask(taskId, { status }); }
    catch { setTasks(prev); /* revert; error toasted globally */ }
  };

  const handleAddTask = async (colKey) => {
    const title = newTitle.trim();
    if (!title || !sprint) { setAddingCol(null); setNewTitle(''); return; }
    try {
      const { data } = await taskApi.createTask(activeProject.id, { title, sprint_id: currentSprintId });
      const created = data.data;
      if (colKey !== 'backlog' && created) await taskApi.updateTask(tid(created), { status: colKey });
      await loadTasks(currentSprintId);
    } catch { /* toasted globally */ }
    finally { setAddingCol(null); setNewTitle(''); }
  };

  const handleAutoAssign = async () => {
    if (!assignPool.length) { toast.error('No developers to assign to. Add developers to the project first.'); return; }
    const unassigned = tasks.filter((t) => !t.assigned_to && t.status !== 'done');
    if (!unassigned.length) { toast.info('All open tasks are already assigned.'); return; }

    // Seed current workload from existing assignments
    const load = new Map(assignPool.map((m) => [String(m.user_id), 0]));
    tasks.forEach((t) => {
      const key = String(t.assigned_to);
      if (t.assigned_to && load.has(key)) load.set(key, load.get(key) + taskWeight(t));
    });

    // Skill match: count how many of a developer's skills appear in the task text
    const skillsOf = (m) => String(m.skills || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    const skillScore = (member, task) => {
      const skills = skillsOf(member);
      if (!skills.length) return 0;
      const text = `${task.title || ''} ${task.description || ''}`.toLowerCase();
      return skills.reduce((n, skill) => (text.includes(skill) ? n + 1 : n), 0);
    };
    const anySkills = assignPool.some((m) => skillsOf(m).length > 0);

    // Heaviest tasks first → better balance
    const queue = [...unassigned].sort((a, b) => taskWeight(b) - taskWeight(a));

    setAssigning(true);
    let done = 0, skillMatched = 0;
    try {
      for (const task of queue) {
        // Pick the best developer: highest skill score, then lowest current load
        let pick = assignPool[0], bestScore = -1, bestLoad = Infinity;
        for (const m of assignPool) {
          const score = skillScore(m, task);
          const l = load.get(String(m.user_id));
          if (score > bestScore || (score === bestScore && l < bestLoad)) {
            bestScore = score; bestLoad = l; pick = m;
          }
        }
        if (bestScore > 0) skillMatched++;
        await taskApi.assignTask(tid(task), pick.user_id);
        load.set(String(pick.user_id), load.get(String(pick.user_id)) + taskWeight(task));
        done++;
      }
      await loadTasks(currentSprintId);
      const detail = anySkills
        ? ` — ${skillMatched} matched by skill, rest balanced by workload`
        : ' (balanced by workload — add skills to members for skill-based matching)';
      toast.success(`Assigned ${done} task${done !== 1 ? 's' : ''} across ${assignPool.length} developer${assignPool.length !== 1 ? 's' : ''}${detail}.`);
    } catch {
      await loadTasks(currentSprintId); /* error toasted globally */
    } finally { setAssigning(false); }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const res = await projectApi.exportJira(activeProject.id, 'csv');
      const url = URL.createObjectURL(new Blob([res.data], { type: 'text/csv' }));
      const a = document.createElement('a'); a.href = url;
      a.download = `${activeProject.name || 'backlog'}-jira.csv`; a.click();
      URL.revokeObjectURL(url);
      toast.success('Exported to Jira CSV.');
    } catch { /* toasted globally */ }
    finally { setExporting(false); }
  };

  // ── Computed ──────────────────────────────────────────────────────────────
  const tasksByStatus = (s) => tasks.filter((t) => t.status === s);
  const donePts  = tasks.filter((t) => t.status === 'done').reduce((s, t) => s + (t.story_points ?? 0), 0);
  const totalPts = tasks.reduce((s, t) => s + (t.story_points ?? 0), 0);
  const pct      = totalPts > 0 ? Math.round((donePts / totalPts) * 100) : 0;

  const sprintIdx = sprints.findIndex((s) => sid(s) === currentSprintId);

  return (
    <div className="flex min-h-screen bg-slate-50 font-sans">
      <Sidebar activePage="planning" onNavigate={onNavigate} />

      <div className="flex-1 ml-64 flex flex-col h-screen overflow-hidden">

        {/* ── Top bar ────────────────────────────────────────────────── */}
        <header className="bg-white border-b border-gray-200 px-5 py-3 flex items-center justify-between shrink-0 gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => setSidebarOpen((v) => !v)}
              className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 shrink-0">
              {sidebarOpen ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
            </button>
            <div className="min-w-0">
              <h1 className="text-base font-bold text-gray-900 truncate">
                {sprint?.name ?? 'Sprint Planning'}
              </h1>
              {sprint && (
                <p className="text-xs text-gray-400 flex items-center gap-1">
                  <Calendar size={10} /> {fmtDate(sprint.start_date)} → {fmtDate(sprint.end_date)}
                </p>
              )}
            </div>

            {/* Sprint progress inline */}
            {sprint && totalPts > 0 && (
              <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-lg px-3 py-1.5 shrink-0">
                <Target size={13} className="text-indigo-500" />
                <div className="w-20 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                  <div className="h-full bg-indigo-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
                </div>
                <span className="text-xs font-bold text-gray-700">{donePts}/{totalPts}<span className="text-gray-400 font-normal"> pts</span></span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Sprint prev/next */}
            {sprints.length > 1 && (
              <div className="flex items-center gap-1 border border-gray-200 rounded-lg overflow-hidden">
                <button disabled={sprintIdx <= 0}
                  onClick={() => setCurrentSprintId(sid(sprints[sprintIdx - 1]))}
                  className="px-2 py-1.5 text-gray-500 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed text-xs">
                  <ChevronLeft size={14} />
                </button>
                <span className="px-2 text-xs text-gray-500 font-medium border-x border-gray-200">
                  {sprintIdx + 1}/{sprints.length}
                </span>
                <button disabled={sprintIdx >= sprints.length - 1}
                  onClick={() => setCurrentSprintId(sid(sprints[sprintIdx + 1]))}
                  className="px-2 py-1.5 text-gray-500 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed text-xs">
                  <ChevronRight size={14} />
                </button>
              </div>
            )}

            {isPM && sprint && (
              <button onClick={handleAutoAssign} disabled={assigning}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-700 text-sm font-bold rounded-lg disabled:opacity-60 border border-purple-200">
                {assigning ? <Loader2 size={14} className="animate-spin" /> : <Wand2 size={14} />}
                <span className="hidden sm:inline">{assigning ? 'Assigning…' : 'Auto-assign'}</span>
              </button>
            )}

            <button onClick={handleExport} disabled={exporting || !sprint}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[#0052CC] hover:bg-blue-700 text-white text-sm font-bold rounded-lg disabled:opacity-50">
              {exporting ? <Loader2 size={14} className="animate-spin" /> : <Share2 size={14} />}
              <span className="hidden sm:inline">{exporting ? 'Exporting…' : 'Export Jira'}</span>
            </button>
          </div>
        </header>

        {/* ── Body ────────────────────────────────────────────────────── */}
        <div className="flex flex-1 overflow-hidden">

          {/* Sprint sidebar */}
          {sidebarOpen && sprints.length > 0 && (
            <aside className="w-56 bg-white border-r border-gray-200 flex flex-col shrink-0 overflow-hidden">
              <div className="px-3 pt-4 pb-2">
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">Sprints</p>
                <div className="flex flex-col gap-1.5 overflow-y-auto" style={{ maxHeight: 'calc(100vh - 180px)' }}>
                  {sprints.map((s) => (
                    <SprintItem key={sid(s)} sprint={s} active={sid(s) === currentSprintId}
                      onClick={() => setCurrentSprintId(sid(s))} />
                  ))}
                </div>
              </div>
              {/* Sprint stats footer */}
              {sprint && (
                <div className="mt-auto border-t border-gray-100 p-3 space-y-2">
                  {[
                    { label: 'Backlog',     count: +sprint.backlog_count     || 0, color: 'bg-slate-300'   },
                    { label: 'In Progress', count: +sprint.in_progress_count || 0, color: 'bg-blue-400'    },
                    { label: 'In Review',   count: +sprint.review_count      || 0, color: 'bg-amber-400'   },
                    { label: 'Done',        count: +sprint.done_count        || 0, color: 'bg-emerald-400' },
                  ].map(({ label, count, color }) => (
                    <div key={label} className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5 text-gray-500">
                        <span className={`w-1.5 h-1.5 rounded-full ${color}`} /> {label}
                      </span>
                      <span className="font-bold text-gray-700">{count}</span>
                    </div>
                  ))}
                </div>
              )}
            </aside>
          )}

          {/* Board area */}
          <div className="flex-1 overflow-x-auto overflow-y-hidden p-5">
            {loading ? (
              <div className="flex h-full items-center justify-center gap-3 text-gray-400">
                <Loader2 size={22} className="animate-spin text-indigo-500" />
                <span className="text-sm">Loading sprints…</span>
              </div>

            ) : !sprint ? (
              /* ── Empty state ─────────────────────────────────────── */
              <div className="flex h-full flex-col items-center justify-center text-center px-8">
                <div className="w-20 h-20 rounded-2xl bg-indigo-50 flex items-center justify-center text-indigo-400 mb-5">
                  <FolderKanban size={36} />
                </div>
                <h2 className="text-xl font-bold text-gray-800 mb-2">No sprints yet</h2>
                <p className="text-gray-500 max-w-sm mb-8 text-sm leading-relaxed">
                  Approve your backlog first, then let the AI generate balanced sprints automatically.
                </p>
                <button onClick={handleGeneratePlan} disabled={generating}
                  className="flex items-center gap-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-lg shadow-indigo-200 disabled:opacity-60">
                  {generating ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
                  {generating ? 'Generating Plan…' : 'Generate Sprint Plan'}
                </button>
                <p className="text-xs text-gray-400 mt-4">Requires an approved backlog from a meeting or document.</p>
              </div>

            ) : (
              /* ── Kanban board ────────────────────────────────────── */
              <div className="flex h-full gap-4 min-w-max">
                {COLUMNS.map((col) => {
                  const colTasks = tasksByStatus(col.key);
                  const isOver   = dragOverCol === col.key;

                  return (
                    <div key={col.key}
                      onDragOver={(e) => { e.preventDefault(); setDragOverCol(col.key); }}
                      onDragLeave={() => setDragOverCol((c) => (c === col.key ? null : c))}
                      onDrop={() => { if (dragId) moveTask(dragId, col.key); setDragOverCol(null); setDragId(null); }}
                      className={`w-72 flex flex-col rounded-2xl border-2 transition-all duration-150 ${
                        isOver ? `${col.dropBg} ${col.ring} scale-[1.01]` : 'border-transparent bg-gray-100/70'}`}
                    >
                      {/* Column header */}
                      <div className="px-3 pt-3 pb-2 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className={`w-2 h-2 rounded-full ${col.dot}`} />
                          <span className={`text-xs font-bold uppercase tracking-wide ${col.color}`}>{col.label}</span>
                          <span className={`text-xs font-bold px-1.5 py-0.5 rounded-full bg-white text-gray-500 border border-gray-200`}>
                            {colTasks.length}
                          </span>
                        </div>
                        <button onClick={() => { setAddingCol(col.key); setNewTitle(''); }}
                          className="w-6 h-6 rounded-lg hover:bg-white flex items-center justify-center text-gray-400 hover:text-indigo-500 transition-colors">
                          <Plus size={14} />
                        </button>
                      </div>

                      {/* Cards */}
                      <div className="flex-1 overflow-y-auto px-2 pb-2 space-y-2">

                        {/* Quick-add */}
                        {addingCol === col.key && (
                          <div className="bg-white rounded-xl border-2 border-indigo-400 p-3 shadow-sm">
                            <input autoFocus value={newTitle} onChange={(e) => setNewTitle(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleAddTask(col.key);
                                if (e.key === 'Escape') { setAddingCol(null); setNewTitle(''); }
                              }}
                              onBlur={() => handleAddTask(col.key)}
                              placeholder="Task title…"
                              className="w-full text-sm outline-none text-gray-800 placeholder-gray-400"
                            />
                          </div>
                        )}

                        {colTasks.map((task) => (
                          <TaskCard key={tid(task)} task={task} colKey={col.key}
                            isDragging={dragId === tid(task)}
                            onDragStart={() => setDragId(tid(task))}
                            onDragEnd={() => setDragId(null)}
                            onClick={() => setSelectedTaskId(tid(task))}
                          />
                        ))}

                        {colTasks.length === 0 && addingCol !== col.key && (
                          <div className={`flex flex-col items-center justify-center py-8 rounded-xl border-2 border-dashed ${
                            isOver ? col.ring : 'border-gray-200'} text-center`}>
                            <GripVertical size={18} className="text-gray-200 mb-1" />
                            <p className="text-xs text-gray-300">Drop here</p>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {selectedTaskId && (
          <TaskDetailModal
            taskId={selectedTaskId}
            members={members}
            canAssign={isPM}
            onUpdated={() => loadTasks(currentSprintId)}
            onClose={() => setSelectedTaskId(null)}
            onDeleted={() => { setSelectedTaskId(null); loadTasks(currentSprintId); }}
          />
        )}
      </div>
    </div>
  );
};

export default PlanningBoard;
