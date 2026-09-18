import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  AlertTriangle, TrendingUp, CheckCircle, Activity,
  Loader2, Download, Users, Zap, ArrowUp, ArrowDown, Minus,
  BarChart3, Target, Clock,
} from 'lucide-react';
import html2canvas from 'html2canvas';
import Sidebar from './Sidebar';
import { useProject } from '../context/ProjectContext';
import { getDashboard } from '../api/analyticsApi';

// ── Count-up animation hook ───────────────────────────────────────────────────
const useCountUp = (target, duration = 900, started = true) => {
  const [value, setValue] = useState(0);
  useEffect(() => {
    // Run the animation inside rAF so setState is never called synchronously in the effect body
    let raf;
    if (!started || target === 0) {
      raf = requestAnimationFrame(() => setValue(target));
      return () => cancelAnimationFrame(raf);
    }
    const start = performance.now();
    const tick = (now) => {
      const p = Math.min((now - start) / duration, 1);
      setValue(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) { raf = requestAnimationFrame(tick); }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, started]);
  return value;
};

// ── Color helpers ─────────────────────────────────────────────────────────────
const AVATAR_PALETTE = [
  ['#818CF8', '#312E81'], ['#34D399', '#065F46'], ['#F59E0B', '#78350F'],
  ['#EC4899', '#831843'], ['#60A5FA', '#1E3A8A'], ['#A78BFA', '#4C1D95'],
];
const avatarColor = (key = '') =>
  AVATAR_PALETTE[[...String(key)].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR_PALETTE.length];

const getInitials = (name = '') =>
  name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2) || '?';

// ── Burndown chart ────────────────────────────────────────────────────────────
const Burndown = ({ data, animated }) => {
  const pathRef = useRef(null);

  useEffect(() => {
    if (!pathRef.current || !animated) return;
    const len = pathRef.current.getTotalLength();
    pathRef.current.style.strokeDasharray = len;
    pathRef.current.style.strokeDashoffset = len;
    pathRef.current.style.transition = 'stroke-dashoffset 1.2s cubic-bezier(0.4,0,0.2,1)';
    requestAnimationFrame(() => { pathRef.current.style.strokeDashoffset = '0'; });
  }, [animated, data]);

  if (!data.length) {
    return (
      <div className="h-56 flex flex-col items-center justify-center gap-2 text-gray-400">
        <BarChart3 size={32} className="opacity-30" />
        <p className="text-sm">No active sprint data yet.</p>
      </div>
    );
  }

  const n = data.length;
  const maxR = Math.max(...data.map((d) => d.remaining), 1);
  const W = 640, H = 220, padL = 36, padR = 20, padT = 16, padB = 30;
  const xf = (i) => padL + (i / Math.max(n - 1, 1)) * (W - padL - padR);
  const yf = (r) => padT + (1 - r / maxR) * (H - padT - padB);

  const actualPts = data.map((d, i) => [xf(i), yf(d.remaining)]);
  const idealPts  = data.map((_, i) => [xf(i), yf(maxR * (1 - i / Math.max(n - 1, 1)))]);

  const polyline = (pts) => pts.map((p) => p.join(',')).join(' ');
  const areaPath = [
    `M ${actualPts[0][0]} ${actualPts[0][1]}`,
    ...actualPts.slice(1).map((p) => `L ${p[0]} ${p[1]}`),
    `L ${actualPts[actualPts.length - 1][0]} ${H - padB}`,
    `L ${actualPts[0][0]} ${H - padB}`,
    'Z',
  ].join(' ');

  const lbl = (d) => new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const yTicks = [0, 0.25, 0.5, 0.75, 1];
  const xLabels = [...new Set([0, Math.floor((n - 1) / 2), n - 1])];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ height: 220 }}>
      <defs>
        <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#6366F1" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#6366F1" stopOpacity="0.02" />
        </linearGradient>
        <linearGradient id="lineGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#818CF8" />
          <stop offset="100%" stopColor="#6366F1" />
        </linearGradient>
      </defs>

      {/* Grid lines */}
      {yTicks.map((g, i) => {
        const yy = padT + g * (H - padT - padB);
        return (
          <g key={i}>
            <line x1={padL} x2={W - padR} y1={yy} y2={yy} stroke="#E5E7EB" strokeWidth="1" />
            <text x={padL - 4} y={yy + 3.5} textAnchor="end" fontSize="9" fill="#9CA3AF">
              {Math.round(maxR * (1 - g))}
            </text>
          </g>
        );
      })}

      {/* Gradient area under actual line */}
      <path d={areaPath} fill="url(#areaGrad)" />

      {/* Ideal line */}
      <polyline points={polyline(idealPts)} fill="none" stroke="#D1D5DB" strokeWidth="1.5" strokeDasharray="5 4" />

      {/* Actual line (animated) */}
      <polyline ref={pathRef} points={polyline(actualPts)} fill="none" stroke="url(#lineGrad)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

      {/* Dots */}
      {actualPts.map(([cx, cy], i) => (
        <g key={i}>
          <circle cx={cx} cy={cy} r="5" fill="white" stroke="#6366F1" strokeWidth="2" />
          <circle cx={cx} cy={cy} r="2.5" fill="#6366F1" />
        </g>
      ))}

      {/* X labels */}
      {xLabels.map((i) => (
        <text key={i} x={xf(i)} y={H - 6} textAnchor="middle" fontSize="9.5" fill="#9CA3AF">{lbl(data[i].day)}</text>
      ))}
    </svg>
  );
};

// ── Main dashboard ────────────────────────────────────────────────────────────
const AnalyticsDashboard = ({ onNavigate }) => {
  const { activeProject } = useProject();
  const [data, setData]         = useState(null);
  const [loading, setLoading]   = useState(true);
  const [exporting, setExporting] = useState(false);
  const [animated, setAnimated] = useState(false);
  const reportRef = useRef(null);

  useEffect(() => {
    if (!activeProject?.id) return;
    setLoading(true); setAnimated(false);
    getDashboard(activeProject.id)
      .then(({ data: res }) => {
        setData(res.data ?? res);
        setTimeout(() => setAnimated(true), 80);
      })
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [activeProject?.id]);

  const velocity = typeof data?.velocity === 'number' ? data.velocity : (data?.velocity?.current ?? 0);
  const burndown  = data?.burndown ?? [];
  const workload  = data?.workload ?? [];
  const health    = data?.sprint_health ?? {};
  const metrics   = data?.metrics ?? {};

  const done   = metrics.done_tasks ?? 0;
  const total  = metrics.total_tasks ?? 0;
  const inProg = metrics.in_progress_tasks ?? 0;
  const pct    = total > 0 ? Math.round((done / total) * 100) : 0;
  const score  = health.score ?? 0;
  const atRisk = !!health.at_risk;
  const maxLoad = Math.max(...workload.map((w) => w.count ?? 0), 1);

  // KPI count-up
  const velDisplay  = useCountUp(Number(velocity.toFixed ? velocity : 0), 900, animated);
  const doneDisplay = useCountUp(done, 800, animated);
  const totDisplay  = useCountUp(total, 800, animated);
  const inPDisplay  = useCountUp(inProg, 700, animated);
  const pctDisplay  = useCountUp(pct, 1000, animated);
  const scoreDisplay = useCountUp(score, 1000, animated);

  const insights = useMemo(() => {
    const list = [];
    if (atRisk) list.push({ tone: 'red', icon: <AlertTriangle size={18} />, title: 'Sprint at risk', body: `Only ${score}% complete — past midpoint.` });
    if (velocity === 0 && total > 0) list.push({ tone: 'yellow', icon: <Clock size={18} />, title: 'No throughput yet', body: 'No tasks completed in recent sprints.' });
    if (workload.length > 0) {
      const top = [...workload].sort((a, b) => (b.count ?? 0) - (a.count ?? 0))[0];
      if (top.count >= 3) list.push({ tone: 'yellow', icon: <Users size={18} />, title: 'Workload imbalance', body: `${top.name} has ${top.count} tasks — consider rebalancing.` });
    }
    if (!atRisk && score >= 70) list.push({ tone: 'green', icon: <Target size={18} />, title: 'On track', body: `Sprint health is strong at ${score}%.` });
    if (!atRisk && velocity > 0) list.push({ tone: 'blue', icon: <TrendingUp size={18} />, title: 'Good velocity', body: `Averaging ${typeof velocity === 'number' ? velocity.toFixed(1) : velocity} pts / sprint.` });
    if (list.length === 0) list.push({ tone: 'blue', icon: <Zap size={18} />, title: 'All steady', body: `${done}/${total} tasks complete. Sprint health ${score}%.` });
    return list;
  }, [atRisk, score, velocity, total, workload, done]);

  const TONE = {
    red:    { bg: 'bg-red-50 border-red-100',       icon: 'text-red-500 bg-red-100',    title: 'text-red-900',    text: 'text-red-600' },
    yellow: { bg: 'bg-amber-50 border-amber-100',   icon: 'text-amber-600 bg-amber-100', title: 'text-amber-900', text: 'text-amber-700' },
    green:  { bg: 'bg-emerald-50 border-emerald-100', icon: 'text-emerald-600 bg-emerald-100', title: 'text-emerald-900', text: 'text-emerald-700' },
    blue:   { bg: 'bg-indigo-50 border-indigo-100', icon: 'text-indigo-600 bg-indigo-100', title: 'text-indigo-900', text: 'text-indigo-700' },
  };

  const handleExport = async () => {
    if (!reportRef.current) return;
    setExporting(true);
    try {
      const canvas = await html2canvas(reportRef.current, { backgroundColor: '#F8FAFC', scale: 2 });
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `${activeProject?.name || 'project'}-analytics.png`;
      a.click();
    } catch { /* best effort — html2canvas failure is non-fatal */ } finally { setExporting(false); }
  };

  return (
    <div className="flex min-h-screen bg-slate-50 font-sans">
      <Sidebar activePage="analytics" onNavigate={onNavigate} />

      <div className="flex-1 ml-64 overflow-y-auto h-screen">

        {/* ── Gradient header ───────────────────────────────────────────── */}
        <div className="relative overflow-hidden bg-gradient-to-br from-indigo-600 via-purple-600 to-violet-700 px-8 pt-8 pb-12">
          {/* Decorative blobs */}
          <div className="absolute -top-10 -right-10 w-64 h-64 bg-white/5 rounded-full blur-3xl" />
          <div className="absolute bottom-0 left-24 w-40 h-40 bg-white/5 rounded-full blur-2xl" />

          <div className="relative flex justify-between items-start">
            <div>
              <p className="text-indigo-200 text-sm font-medium mb-1">
                {activeProject?.name || 'Project'}
              </p>
              <h1 className="text-3xl font-bold text-white">Analytics &amp; Risk</h1>
              <p className="text-indigo-200 text-sm mt-1.5">Real-time insights from your sprint data.</p>
            </div>
            <button onClick={handleExport} disabled={exporting || !data || loading}
              className="flex items-center gap-2 px-4 py-2.5 bg-white/10 hover:bg-white/20 backdrop-blur-sm text-white text-sm font-medium rounded-xl border border-white/20 disabled:opacity-40 transition-colors">
              {exporting ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
              {exporting ? 'Exporting…' : 'Download Report'}
            </button>
          </div>

          {/* Sprint health pill in header */}
          {!loading && data && (
            <div className="relative mt-6 flex items-center gap-3">
              <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border backdrop-blur-sm ${
                atRisk ? 'bg-red-500/20 border-red-400/40 text-red-100' : 'bg-green-500/20 border-green-400/40 text-green-100'}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${atRisk ? 'bg-red-300 animate-pulse' : 'bg-green-300'}`} />
                {atRisk ? 'Sprint at Risk' : 'Sprint Healthy'}
              </span>
              <span className="text-indigo-200 text-xs">{done} of {total} tasks complete</span>
            </div>
          )}
        </div>

        {/* ── Content (pulls up over the header) ───────────────────────── */}
        <div className="px-8 -mt-6 pb-10">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-24 gap-3">
              <div className="relative">
                <div className="w-14 h-14 rounded-full bg-indigo-100 flex items-center justify-center">
                  <Loader2 size={24} className="text-indigo-500 animate-spin" />
                </div>
              </div>
              <p className="text-gray-500 text-sm">Loading analytics…</p>
            </div>
          ) : (
            <div ref={reportRef} className="space-y-6">

              {/* ── KPI CARDS ─────────────────────────────────────────── */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">

                {/* Velocity */}
                <div className={`bg-white rounded-2xl p-5 shadow-sm border border-gray-100 transition-all duration-500 ${animated ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}
                  style={{ transitionDelay: '0ms' }}>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-500">
                      <TrendingUp size={20} />
                    </div>
                    <span className="text-xs font-medium text-gray-400">pts/sprint</span>
                  </div>
                  <p className="text-3xl font-bold text-gray-900 tabular-nums">{velDisplay}</p>
                  <p className="text-xs text-gray-400 mt-1">Sprint velocity</p>
                  <p className="text-[11px] text-indigo-500 mt-2 font-medium">avg over last 3 sprints</p>
                </div>

                {/* Sprint Health */}
                <div className={`bg-white rounded-2xl p-5 shadow-sm border border-gray-100 transition-all duration-500 ${animated ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}
                  style={{ transitionDelay: '80ms' }}>
                  <div className="flex items-center justify-between mb-4">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${atRisk ? 'bg-red-50 text-red-500' : 'bg-emerald-50 text-emerald-500'}`}>
                      <AlertTriangle size={20} />
                    </div>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${atRisk ? 'bg-red-100 text-red-600' : 'bg-emerald-100 text-emerald-600'}`}>
                      {atRisk ? 'AT RISK' : 'HEALTHY'}
                    </span>
                  </div>
                  <p className="text-3xl font-bold text-gray-900 tabular-nums">{scoreDisplay}%</p>
                  <p className="text-xs text-gray-400 mt-1">Sprint health</p>
                  {/* Mini progress ring */}
                  <div className="mt-3 w-full bg-gray-100 h-1.5 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full transition-all duration-1000 ${atRisk ? 'bg-red-400' : 'bg-emerald-400'}`}
                      style={{ width: animated ? `${score}%` : '0%' }} />
                  </div>
                </div>

                {/* Tasks Completed */}
                <div className={`bg-white rounded-2xl p-5 shadow-sm border border-gray-100 transition-all duration-500 ${animated ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}
                  style={{ transitionDelay: '160ms' }}>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center text-purple-500">
                      <CheckCircle size={20} />
                    </div>
                    <span className="text-xs font-medium text-gray-400">{pctDisplay}%</span>
                  </div>
                  <p className="text-3xl font-bold text-gray-900 tabular-nums">{doneDisplay}<span className="text-base text-gray-300 font-normal"> / {totDisplay}</span></p>
                  <p className="text-xs text-gray-400 mt-1">Tasks completed</p>
                  <div className="mt-3 w-full bg-gray-100 h-1.5 rounded-full overflow-hidden">
                    <div className="h-full rounded-full bg-purple-400 transition-all duration-1000"
                      style={{ width: animated ? `${pct}%` : '0%' }} />
                  </div>
                </div>

                {/* In Progress */}
                <div className={`bg-white rounded-2xl p-5 shadow-sm border border-gray-100 transition-all duration-500 ${animated ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}
                  style={{ transitionDelay: '240ms' }}>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center text-amber-500">
                      <Activity size={20} />
                    </div>
                    {inProg > 0 && <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />}
                  </div>
                  <p className="text-3xl font-bold text-gray-900 tabular-nums">{inPDisplay}</p>
                  <p className="text-xs text-gray-400 mt-1">In progress</p>
                  <p className="text-[11px] text-amber-500 mt-2 font-medium">tasks currently active</p>
                </div>
              </div>

              {/* ── BURNDOWN + WORKLOAD ───────────────────────────────── */}
              <div className={`grid grid-cols-1 lg:grid-cols-3 gap-4 transition-all duration-700 ${animated ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}
                style={{ transitionDelay: '320ms' }}>

                {/* Burndown */}
                <div className="lg:col-span-2 bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                  <div className="flex justify-between items-center mb-5">
                    <div>
                      <h3 className="font-bold text-gray-900">Burndown Chart</h3>
                      <p className="text-xs text-gray-400 mt-0.5">Active sprint remaining work</p>
                    </div>
                    <div className="flex gap-4 text-xs text-gray-400">
                      <span className="flex items-center gap-1.5">
                        <span className="w-5 h-0.5 bg-gray-300 rounded" style={{ borderTop: '2px dashed #D1D5DB', background: 'none', display: 'block', width: 20 }} />
                        Ideal
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="w-5 h-0.5 rounded bg-indigo-500 block" />
                        Actual
                      </span>
                    </div>
                  </div>
                  <Burndown data={burndown} animated={animated} />
                </div>

                {/* Workload */}
                <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                  <div className="flex items-center justify-between mb-5">
                    <div>
                      <h3 className="font-bold text-gray-900">Workload</h3>
                      <p className="text-xs text-gray-400 mt-0.5">Active tasks per member</p>
                    </div>
                    <Users size={16} className="text-gray-300" />
                  </div>

                  {workload.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-40 gap-2 text-gray-300">
                      <Users size={28} />
                      <p className="text-sm">No assignments yet</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {workload.map((w, i) => {
                        const pct = Math.round((w.count / maxLoad) * 100);
                        const [fg] = avatarColor(w.name);
                        return (
                          <div key={w.user_id ?? i} className={`transition-all duration-500 ${animated ? 'opacity-100' : 'opacity-0'}`}
                            style={{ transitionDelay: `${400 + i * 80}ms` }}>
                            <div className="flex items-center justify-between mb-1.5">
                              <div className="flex items-center gap-2">
                                <div className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0"
                                  style={{ background: fg }}>
                                  {getInitials(w.name)}
                                </div>
                                <span className="text-sm font-medium text-gray-700 truncate max-w-[100px]">{w.name}</span>
                              </div>
                              <span className="text-xs font-bold text-gray-500">{w.count}</span>
                            </div>
                            <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
                              <div className="h-2 rounded-full transition-all duration-700"
                                style={{
                                  width: animated ? `${pct}%` : '0%',
                                  background: fg,
                                  transitionDelay: `${420 + i * 80}ms`,
                                }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* ── INSIGHTS ──────────────────────────────────────────── */}
              <div className={`transition-all duration-700 ${animated ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}
                style={{ transitionDelay: '480ms' }}>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-bold text-gray-800 flex items-center gap-2">
                    <Zap size={16} className="text-indigo-400" /> Risk &amp; Insights
                  </h3>
                  <span className="text-xs text-gray-400">{insights.length} insight{insights.length !== 1 ? 's' : ''} detected</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {insights.map((ins, i) => {
                    const c = TONE[ins.tone];
                    return (
                      <div key={i}
                        className={`p-4 ${c.bg} border rounded-2xl flex gap-3 items-start transition-all duration-500 ${animated ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'}`}
                        style={{ transitionDelay: `${500 + i * 60}ms` }}>
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${c.icon}`}>
                          {ins.icon}
                        </div>
                        <div>
                          <p className={`text-sm font-bold ${c.title}`}>{ins.title}</p>
                          <p className={`text-xs leading-relaxed mt-0.5 ${c.text}`}>{ins.body}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* ── Sprint summary footer ──────────────────────────────── */}
              {(burndown.length > 0 || workload.length > 0) && (
                <div className={`bg-gradient-to-r from-indigo-600 to-purple-600 rounded-2xl p-5 flex items-center justify-between text-white transition-all duration-700 ${animated ? 'opacity-100' : 'opacity-0'}`}
                  style={{ transitionDelay: '640ms' }}>
                  <div>
                    <p className="text-indigo-200 text-xs font-medium mb-0.5">Overall completion</p>
                    <p className="text-2xl font-bold">{pct}% done</p>
                    <p className="text-indigo-200 text-xs mt-0.5">{done} of {total} tasks across all sprints</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-center">
                      <p className="text-2xl font-bold">{workload.length}</p>
                      <p className="text-indigo-200 text-xs">devs active</p>
                    </div>
                    <div className="w-px h-10 bg-white/20" />
                    <div className="text-center">
                      <p className="text-2xl font-bold">{typeof velocity === 'number' ? velocity.toFixed(1) : velocity}</p>
                      <p className="text-indigo-200 text-xs">velocity</p>
                    </div>
                  </div>
                </div>
              )}

            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AnalyticsDashboard;
