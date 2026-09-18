import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  UserPlus, Mic, FileText, Kanban, Map, PieChart, Network,
  TrendingUp, CheckCircle, Activity, Users, ArrowRight, Clock,
} from 'lucide-react';
import { useProject } from '../context/ProjectContext';
import * as projectApi from '../api/projectApi';
import { getMetrics, getActivities } from '../api/analyticsApi';
import { normalizeMember, normalizeList } from '../lib/normalize';
import InviteMemberModal from './InviteMemberModal';
import Sidebar from './Sidebar';

const getInitials = (name = '') =>
  name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2) || '?';

const AVATAR_PALETTE = [
  'bg-indigo-500', 'bg-blue-500', 'bg-purple-500',
  'bg-emerald-500', 'bg-orange-500', 'bg-pink-500', 'bg-teal-500',
];
const avatarColor = (key = '') =>
  AVATAR_PALETTE[[...String(key)].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR_PALETTE.length];

const STATUS_DOT = {
  done: 'bg-emerald-500', in_progress: 'bg-blue-500', review: 'bg-amber-500', backlog: 'bg-slate-400',
};

const timeAgo = (dateStr) => {
  if (!dateStr) return '';
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1)  return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24)  return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
};

// Count-up hook
const useCountUp = (target, started, duration = 900) => {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf;
    if (!started || !target) { raf = requestAnimationFrame(() => setV(target || 0)); return () => cancelAnimationFrame(raf); }
    const start = performance.now();
    const tick = (now) => {
      const p = Math.min((now - start) / duration, 1);
      setV(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, started, duration]);
  return v;
};

const WORKSPACES = [
  { label: 'Meeting Intelligence', sub: 'Upload audio & extract requirements', route: 'home-meetings', icon: Mic,     color: 'bg-red-50 text-red-500' },
  { label: 'Document Parser',      sub: 'Turn docs into a backlog',            route: 'home-parser',   icon: FileText, color: 'bg-blue-50 text-blue-500' },
  { label: 'Sprint Planning',      sub: 'Kanban board & task assignment',      route: 'planning',      icon: Kanban,   color: 'bg-indigo-50 text-indigo-500' },
  { label: 'Roadmap',              sub: 'Sprint timeline view',                route: 'roadmap',       icon: Map,      color: 'bg-purple-50 text-purple-500' },
  { label: 'Analytics',            sub: 'Velocity, burndown & risk',           route: 'analytics',     icon: PieChart, color: 'bg-emerald-50 text-emerald-500' },
  { label: 'WBS Diagram',          sub: 'Work breakdown structure',            route: 'home-wbs',      icon: Network,  color: 'bg-orange-50 text-orange-500' },
];

const HomeProjectOverview = ({ onNavigate }) => {
  const { activeProject } = useProject();

  const [members, setMembers]       = useState([]);
  const [metrics, setMetrics]       = useState(null);
  const [activities, setActivities] = useState([]);
  const [showInvite, setShowInvite] = useState(false);
  const [animated, setAnimated]     = useState(false);
  const loadedRef = useRef(false);

  const fetchMembers = useCallback((id) => {
    projectApi.getProjectMembers(id)
      .then(({ data }) => setMembers(normalizeList(data.data, normalizeMember)))
      .catch(() => setMembers([]));
  }, []);

  useEffect(() => {
    if (!activeProject) { onNavigate('dashboard'); return; }
    const id = activeProject.id;
    fetchMembers(id);
    getMetrics(id).then(({ data }) => setMetrics(data.data ?? data)).catch(() => setMetrics(null));
    getActivities(id).then(({ data }) => setActivities(data.data ?? [])).catch(() => setActivities([]));
    if (!loadedRef.current) { loadedRef.current = true; requestAnimationFrame(() => setAnimated(true)); }
  }, [activeProject, onNavigate, fetchMembers]);

  const project    = activeProject || {};
  const progress   = metrics?.progress_percent ?? 0;
  const tasksDone  = metrics?.done_tasks ?? 0;
  const tasksTotal = metrics?.total_tasks ?? 0;
  const inProgress = metrics?.in_progress_tasks ?? 0;
  const epicCount  = metrics?.epic_count ?? null;

  const progressC = useCountUp(progress, animated);
  const doneC     = useCountUp(tasksDone, animated);
  const inProgC   = useCountUp(inProgress, animated);
  const memC      = useCountUp(members.length, animated);

  const KPIS = [
    { label: 'Overall Progress', value: `${progressC}%`, icon: <TrendingUp size={20} />, color: 'text-indigo-500 bg-indigo-50', bar: progress },
    { label: 'Tasks Completed',  value: doneC, sub: `of ${tasksTotal} total`, icon: <CheckCircle size={20} />, color: 'text-emerald-500 bg-emerald-50' },
    { label: 'In Progress',      value: inProgC, sub: 'tasks active now', icon: <Activity size={20} />, color: 'text-amber-500 bg-amber-50' },
    { label: 'Team Members',     value: memC, sub: epicCount != null ? `${epicCount} epic${epicCount !== 1 ? 's' : ''}` : 'collaborators', icon: <Users size={20} />, color: 'text-purple-500 bg-purple-50' },
  ];

  return (
    <div className="flex min-h-screen bg-slate-50 font-sans">
      <Sidebar activePage="home-overview" onNavigate={onNavigate} />
      <div className="flex-1 ml-64 overflow-y-auto h-screen">

        {/* ── Gradient header ── */}
        <div className="relative overflow-hidden bg-gradient-to-br from-indigo-600 via-purple-600 to-violet-700 px-8 pt-8 pb-12">
          <div className="absolute -top-10 -right-10 w-64 h-64 bg-white/5 rounded-full blur-3xl" />
          <div className="absolute bottom-0 left-32 w-40 h-40 bg-white/5 rounded-full blur-2xl" />

          <div className="relative flex items-start justify-between gap-4 flex-wrap">
            <div>
              <div className="flex items-center gap-3 mb-1.5">
                <h1 className="text-3xl font-bold text-white">{project.name || 'Loading…'}</h1>
                <span className="px-2.5 py-1 bg-emerald-400/20 border border-emerald-300/40 text-emerald-100 text-xs font-bold rounded-full uppercase tracking-wide flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse" /> Active
                </span>
              </div>
              {project.description && <p className="text-indigo-200 text-sm max-w-xl">{project.description}</p>}
            </div>

            <div className="flex items-center gap-4">
              <div className="flex -space-x-2.5">
                {members.slice(0, 4).map((m, i) => (
                  <div key={m.id ?? i}
                    className={`w-10 h-10 rounded-full border-2 border-white/30 flex items-center justify-center font-bold text-xs text-white ${avatarColor(m.fullName || m.name)}`}
                    style={{ zIndex: 40 - i }} title={m.fullName || m.name}>
                    {getInitials(m.fullName || m.name || '')}
                  </div>
                ))}
                {members.length > 4 && (
                  <div className="w-10 h-10 rounded-full border-2 border-white/30 bg-white/15 text-white flex items-center justify-center font-bold text-xs">
                    +{members.length - 4}
                  </div>
                )}
              </div>
              <button onClick={() => setShowInvite(true)}
                className="flex items-center gap-2 bg-white/15 hover:bg-white/25 backdrop-blur-sm text-white px-4 py-2.5 rounded-xl font-medium border border-white/20 transition-colors">
                <UserPlus size={16} /> Invite
              </button>
            </div>
          </div>
        </div>

        {showInvite && (
          <InviteMemberModal
            projectId={activeProject?.id}
            members={members}
            onClose={() => setShowInvite(false)}
            onMembersChanged={() => activeProject?.id && fetchMembers(activeProject.id)}
          />
        )}

        {/* ── Content ── */}
        <div className="px-8 -mt-6 pb-10 space-y-6">

          {/* KPI cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {KPIS.map((k, i) => (
              <div key={k.label}
                className={`bg-white rounded-2xl p-5 shadow-sm border border-gray-100 transition-all duration-500 ${animated ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}
                style={{ transitionDelay: `${i * 70}ms` }}>
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-4 ${k.color}`}>{k.icon}</div>
                <p className="text-3xl font-bold text-gray-900 tabular-nums">{k.value}</p>
                <p className="text-xs text-gray-400 mt-1">{k.label}</p>
                {k.bar != null ? (
                  <div className="mt-3 w-full bg-gray-100 h-1.5 rounded-full overflow-hidden">
                    <div className="h-full bg-indigo-500 rounded-full transition-all duration-1000" style={{ width: animated ? `${k.bar}%` : '0%' }} />
                  </div>
                ) : k.sub ? <p className="text-[11px] text-gray-400 mt-2">{k.sub}</p> : null}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">

            {/* Activities */}
            <div className={`lg:col-span-3 bg-white rounded-2xl border border-gray-100 shadow-sm p-6 transition-all duration-700 ${animated ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}
              style={{ transitionDelay: '280ms' }}>
              <div className="flex items-center justify-between mb-5">
                <h2 className="font-bold text-gray-800 flex items-center gap-2"><Activity size={17} className="text-indigo-400" /> Recent Activity</h2>
                <button onClick={() => onNavigate('home-project-settings')} className="text-indigo-600 text-xs font-medium hover:underline">View all</button>
              </div>

              {activities.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-gray-300">
                  <Activity size={28} className="mb-2" />
                  <p className="text-sm">No recent activity yet.</p>
                </div>
              ) : (
                <div className="space-y-1">
                  {activities.slice(0, 6).map((act, i) => {
                    const name = act.actor_name || act.title || 'Update';
                    return (
                      <div key={act.task_id ?? i} className="flex items-start gap-3 py-2.5 border-b border-gray-50 last:border-0">
                        <span className={`w-8 h-8 rounded-full shrink-0 flex items-center justify-center text-[10px] font-bold text-white ${avatarColor(act.actor_name || 'x')}`}>
                          {getInitials(act.actor_name || '?')}
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-800 truncate">{act.title ?? act.description ?? name}</p>
                          <p className="text-xs text-gray-400 flex items-center gap-1.5 mt-0.5">
                            <Clock size={11} /> {timeAgo(act.updated_at ?? act.created_at ?? act.timestamp)}
                            {act.actor_name && <> · {act.actor_name}</>}
                          </p>
                        </div>
                        {act.status && (
                          <span className="flex items-center gap-1.5 text-[10px] font-bold text-gray-500 shrink-0 mt-1">
                            <span className={`w-2 h-2 rounded-full ${STATUS_DOT[act.status] ?? STATUS_DOT.backlog}`} />
                            {act.status.replace('_', ' ')}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Quick Workspaces */}
            <div className={`lg:col-span-2 transition-all duration-700 ${animated ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}
              style={{ transitionDelay: '360ms' }}>
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
                <h2 className="font-bold text-gray-800 mb-4">Quick Access</h2>
                <div className="space-y-2">
                  {WORKSPACES.map((ws) => {
                    const Icon = ws.icon;
                    return (
                      <button key={ws.route} onClick={() => onNavigate(ws.route)}
                        className="w-full flex items-center gap-3 p-3 rounded-xl border border-gray-100 hover:border-indigo-200 hover:bg-indigo-50/50 transition-all text-left group">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${ws.color}`}>
                          <Icon size={18} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-gray-800 text-sm">{ws.label}</p>
                          <p className="text-xs text-gray-400 truncate">{ws.sub}</p>
                        </div>
                        <ArrowRight size={15} className="text-gray-300 group-hover:text-indigo-500 group-hover:translate-x-0.5 transition-all shrink-0" />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default HomeProjectOverview;
