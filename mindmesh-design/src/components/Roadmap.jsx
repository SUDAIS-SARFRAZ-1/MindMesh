import React, { useState, useEffect, useRef } from 'react';
import {
  Download, Map, Loader2, Sparkles, CalendarRange,
  CheckCircle2, Circle, AlertCircle, Clock, Flag,
} from 'lucide-react';
import html2canvas from 'html2canvas';
import Sidebar from './Sidebar';
import { useProject } from '../context/ProjectContext';
import { getRoadmap } from '../api/projectApi';

const STATUS = {
  completed: { bar: 'from-emerald-500 to-green-500', badge: 'bg-emerald-100 text-emerald-700', dot: 'bg-emerald-500', label: 'Completed', icon: CheckCircle2 },
  active:    { bar: 'from-indigo-500 to-blue-500',   badge: 'bg-indigo-100 text-indigo-700',   dot: 'bg-indigo-500',  label: 'Active',    icon: Circle },
  'at-risk': { bar: 'from-red-500 to-rose-500',      badge: 'bg-red-100 text-red-700',         dot: 'bg-red-500',     label: 'At Risk',   icon: AlertCircle },
  planning:  { bar: 'from-slate-400 to-slate-500',   badge: 'bg-slate-100 text-slate-600',     dot: 'bg-slate-400',   label: 'Planning',  icon: Clock },
};

const fmt = (d) => d ? new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '—';
const num = (v) => parseInt(v) || 0;

const Roadmap = ({ onNavigate }) => {
  const { activeProject } = useProject();
  const [sprints, setSprints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [animated, setAnimated] = useState(false);
  const timelineRef = useRef(null);

  useEffect(() => {
    if (!activeProject?.id) return;
    setLoading(true); setAnimated(false);
    getRoadmap(activeProject.id)
      .then(({ data }) => {
        setSprints((data.data ?? []).filter((s) => s.start_date && s.end_date));
        setTimeout(() => setAnimated(true), 100);
      })
      .catch(() => setSprints([]))
      .finally(() => setLoading(false));
  }, [activeProject?.id]);

  // Real time axis
  const dates = sprints.flatMap((s) => [new Date(s.start_date), new Date(s.end_date)]);
  const min = dates.length ? new Date(Math.min(...dates)) : null;
  const max = dates.length ? new Date(Math.max(...dates)) : null;
  const totalMs = min && max ? Math.max(max - min, 1) : 1;
  const pct = (d) => ((new Date(d) - min) / totalMs) * 100;

  const ticks = min && max
    ? Array.from({ length: 5 }, (_, i) => new Date(min.getTime() + (totalMs * i) / 4))
    : [];

  // "Today" marker (only if within range)
  const now = new Date();
  const todayPct = min && max && now >= min && now <= max ? pct(now) : null;

  // Summary stats
  const counts = sprints.reduce((acc, s) => { acc[s.status] = (acc[s.status] || 0) + 1; return acc; }, {});
  const totalTasks = sprints.reduce((a, s) => a + num(s.task_count), 0);
  const doneTasks  = sprints.reduce((a, s) => a + num(s.done_count), 0);
  const overallPct = totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0;

  const handleExport = async () => {
    if (!timelineRef.current) return;
    setExporting(true);
    try {
      const canvas = await html2canvas(timelineRef.current, { backgroundColor: '#ffffff', scale: 2 });
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `${activeProject?.name || 'project'}-roadmap.png`;
      a.click();
    } catch { /* best effort */ } finally { setExporting(false); }
  };

  return (
    <div className="flex min-h-screen bg-slate-50 font-sans">
      <Sidebar activePage="roadmap" onNavigate={onNavigate} />

      <div className="flex-1 ml-64 overflow-y-auto h-screen">

        {/* ── Gradient header ── */}
        <div className="relative overflow-hidden bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-600 px-8 pt-8 pb-12">
          <div className="absolute -top-12 -right-12 w-64 h-64 bg-white/5 rounded-full blur-3xl" />
          <div className="absolute bottom-0 left-32 w-40 h-40 bg-white/5 rounded-full blur-2xl" />

          <div className="relative flex justify-between items-start">
            <div>
              <p className="text-blue-200 text-sm font-medium mb-1">{activeProject?.name || 'Project'}</p>
              <h1 className="text-3xl font-bold text-white flex items-center gap-2.5"><Map size={26} /> Roadmap</h1>
              <p className="text-blue-200 text-sm mt-1.5">
                {sprints.length} sprint{sprints.length !== 1 ? 's' : ''} · {doneTasks}/{totalTasks} tasks complete
              </p>
            </div>
            <button onClick={handleExport} disabled={exporting || sprints.length === 0}
              className="flex items-center gap-2 px-4 py-2.5 bg-white/10 hover:bg-white/20 backdrop-blur-sm text-white text-sm font-medium rounded-xl border border-white/20 disabled:opacity-40 transition-colors">
              {exporting ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
              {exporting ? 'Exporting…' : 'Export PNG'}
            </button>
          </div>

          {/* Status legend */}
          {!loading && sprints.length > 0 && (
            <div className="relative mt-6 flex flex-wrap items-center gap-4">
              {Object.entries(STATUS).map(([key, s]) => (
                counts[key] ? (
                  <span key={key} className="flex items-center gap-1.5 text-xs text-blue-100">
                    <span className={`w-2 h-2 rounded-full ${s.dot}`} /> {s.label} ({counts[key]})
                  </span>
                ) : null
              ))}
            </div>
          )}
        </div>

        {/* ── Content ── */}
        <div className="px-8 -mt-6 pb-10">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-24 gap-3">
              <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
              <p className="text-gray-500 text-sm">Loading roadmap…</p>
            </div>

          ) : sprints.length === 0 ? (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm flex flex-col items-center justify-center py-20 text-center px-8">
              <div className="h-16 w-16 rounded-2xl bg-indigo-50 flex items-center justify-center text-indigo-400 mb-4">
                <CalendarRange size={32} />
              </div>
              <h2 className="text-xl font-bold text-gray-800 mb-2">No roadmap yet</h2>
              <p className="text-gray-500 max-w-sm mb-6 text-sm">
                The roadmap plots your sprints on a timeline. Generate a sprint plan from your approved backlog first.
              </p>
              <button onClick={() => onNavigate('planning')}
                className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-lg shadow-indigo-200">
                <Sparkles size={16} /> Go to Sprint Planning
              </button>
            </div>

          ) : (
            <div className="space-y-5">

              {/* Summary cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Total Sprints', value: sprints.length,           icon: <Flag size={18} />,         color: 'text-indigo-500 bg-indigo-50' },
                  { label: 'Completed',     value: counts.completed || 0,     icon: <CheckCircle2 size={18} />, color: 'text-emerald-500 bg-emerald-50' },
                  { label: 'In Progress',   value: counts.active || 0,        icon: <Circle size={18} />,       color: 'text-blue-500 bg-blue-50' },
                  { label: 'Overall Done',  value: `${overallPct}%`,          icon: <Sparkles size={18} />,     color: 'text-purple-500 bg-purple-50' },
                ].map((c, i) => (
                  <div key={c.label}
                    className={`bg-white rounded-2xl p-4 shadow-sm border border-gray-100 transition-all duration-500 ${animated ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}
                    style={{ transitionDelay: `${i * 60}ms` }}>
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-3 ${c.color}`}>{c.icon}</div>
                    <p className="text-2xl font-bold text-gray-900">{c.value}</p>
                    <p className="text-xs text-gray-400 mt-0.5">{c.label}</p>
                  </div>
                ))}
              </div>

              {/* Gantt timeline */}
              <div ref={timelineRef} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">

                {/* Axis header */}
                <div className="flex border-b border-gray-100 bg-slate-50/60">
                  <div className="w-64 shrink-0 p-4 border-r border-gray-100 text-xs font-bold text-gray-500 uppercase tracking-wide">Sprint</div>
                  <div className="flex-1 relative h-12 min-w-[420px]">
                    {ticks.map((t, i) => (
                      <div key={i} className="absolute top-0 h-full flex items-center"
                        style={{ left: `${(i / 4) * 100}%`, transform: i === 4 ? 'translateX(-100%)' : i === 0 ? 'none' : 'translateX(-50%)' }}>
                        <span className="text-[11px] font-semibold text-gray-400 px-2">{fmt(t)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Rows */}
                <div className="divide-y divide-gray-50">
                  {sprints.map((s, idx) => {
                    const total = num(s.task_count), done = num(s.done_count);
                    const progress = total ? Math.round((done / total) * 100) : 0;
                    const st = STATUS[s.status] ?? STATUS.planning;
                    const left = pct(s.start_date);
                    const width = Math.max(pct(s.end_date) - left, 4);
                    const Icon = st.icon;

                    return (
                      <div key={s.sprint_id} className="flex hover:bg-slate-50/50 transition-colors group">
                        {/* Left: info */}
                        <div className="w-64 shrink-0 p-3.5 border-r border-gray-100 flex flex-col justify-center">
                          <div className="flex items-center justify-between mb-1.5">
                            <h3 className="text-sm font-bold text-gray-800 truncate flex items-center gap-1.5">
                              <Icon size={13} className={st.badge.split(' ')[1]} /> {s.name}
                            </h3>
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${st.badge}`}>{st.label}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                              <div className={`h-full rounded-full bg-gradient-to-r ${st.bar} transition-all duration-700`}
                                style={{ width: animated ? `${progress}%` : '0%', transitionDelay: `${idx * 50}ms` }} />
                            </div>
                            <span className="text-[10px] text-gray-400 font-mono shrink-0">{done}/{total}</span>
                          </div>
                        </div>

                        {/* Right: Gantt bar */}
                        <div className="flex-1 relative min-w-[420px] py-4">
                          {/* guidelines */}
                          <div className="absolute inset-0 pointer-events-none">
                            {[1, 2, 3].map((i) => (
                              <div key={i} className="absolute top-0 h-full border-l border-dashed border-gray-100" style={{ left: `${(i / 4) * 100}%` }} />
                            ))}
                          </div>
                          {/* today marker */}
                          {todayPct != null && (
                            <div className="absolute top-0 h-full border-l-2 border-red-300 z-10" style={{ left: `${todayPct}%` }} />
                          )}
                          {/* bar */}
                          <div
                            className={`absolute top-1/2 -translate-y-1/2 h-9 rounded-lg shadow-sm bg-gradient-to-r ${st.bar} flex items-center px-3 overflow-hidden transition-all duration-700 ease-out`}
                            style={{
                              left: `${left}%`,
                              width: animated ? `${width}%` : '0%',
                              transitionDelay: `${idx * 60}ms`,
                            }}
                            title={`${fmt(s.start_date)} → ${fmt(s.end_date)} · ${progress}%`}
                          >
                            <span className="text-xs font-bold text-white drop-shadow truncate">{progress}%</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Today legend */}
                {todayPct != null && (
                  <div className="px-4 py-2.5 border-t border-gray-100 bg-slate-50/40 flex items-center gap-2">
                    <span className="w-4 border-t-2 border-red-300" />
                    <span className="text-[11px] text-gray-400">Today · {fmt(now)}</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Roadmap;
