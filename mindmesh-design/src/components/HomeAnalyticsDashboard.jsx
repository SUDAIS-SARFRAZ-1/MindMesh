import React, { useState, useEffect } from 'react';
import { useProject } from '../context/ProjectContext';
import { getDashboard } from '../api/analyticsApi';

const HomeAnalyticsDashboard = ({ onNavigate }) => {
  const { activeProject } = useProject();
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!activeProject?.id) { onNavigate('dashboard'); return; }
    setLoading(true);
    getDashboard(activeProject.id)
      .then(({ data: res }) => setData(res.data ?? res))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [activeProject?.id, onNavigate]);

  const velocity     = typeof data?.velocity === 'number' ? { current: data.velocity } : (data?.velocity ?? {});
  const sprintHealth = data?.sprint_health ?? {};
  const workload     = data?.workload     ?? [];
  const insights     = sprintHealth.insights ?? [];

  const burndownStatus = data?.burndown?.length
    ? (data.burndown.at(-1)?.actual <= data.burndown.at(-1)?.ideal ? 'On Track' : 'Behind')
    : '—';

  const remainingPts = data?.burndown?.length
    ? data.burndown.at(-1)?.actual ?? 0
    : null;

  const maxHours = Math.max(...workload.map((w) => w.hours ?? 0), 1);
  const capacityPct = workload.length
    ? Math.round((workload.reduce((s, w) => s + (w.hours ?? 0), 0) / (workload.length * 53)) * 100)
    : null;

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans">
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-4">
          <button onClick={() => onNavigate('home-overview')} className="text-gray-500 hover:text-indigo-600 font-medium flex items-center gap-1 text-sm">
            ← Back
          </button>
          <div className="h-6 w-px bg-gray-300" />
          <h1 className="text-xl font-bold text-gray-800">Analytics Agent Output</h1>
        </div>
        <span className="px-3 py-1 bg-green-50 text-green-700 border border-green-200 text-sm font-semibold rounded-full flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" /> Agent Online
        </span>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto p-6 flex flex-col gap-6">
        {loading ? (
          <div className="flex justify-center py-20">
            <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <>
            {/* KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm border-t-4 border-t-indigo-500">
                <p className="text-sm text-gray-500 font-medium mb-1">Current Velocity</p>
                <h2 className="text-3xl font-bold text-gray-800">
                  {velocity.current ?? '—'} <span className="text-lg text-gray-500 font-normal">pts/sprint</span>
                </h2>
                {velocity.change_pct != null && (
                  <p className={`text-xs mt-2 font-medium ${velocity.change_pct >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                    {velocity.change_pct >= 0 ? '↑' : '↓'} {Math.abs(velocity.change_pct)}% from last sprint
                  </p>
                )}
              </div>

              <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm border-t-4 border-t-blue-500">
                <p className="text-sm text-gray-500 font-medium mb-1">Sprint Burndown</p>
                <h2 className="text-3xl font-bold text-gray-800">{burndownStatus}</h2>
                {remainingPts != null && (
                  <p className="text-xs text-gray-500 mt-2 font-medium">{remainingPts} points remaining</p>
                )}
              </div>

              <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm border-t-4 border-t-purple-500">
                <p className="text-sm text-gray-500 font-medium mb-1">Team Workload</p>
                <h2 className="text-3xl font-bold text-gray-800">
                  {capacityPct != null ? (capacityPct > 90 ? 'Heavy' : capacityPct > 70 ? 'Balanced' : 'Light') : '—'}
                </h2>
                {capacityPct != null && (
                  <p className="text-xs text-gray-500 mt-2 font-medium">Capacity at {capacityPct}%</p>
                )}
              </div>

              <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm border-t-4 border-t-green-500">
                <p className="text-sm text-gray-500 font-medium mb-1">Sprint Health</p>
                <h2 className="text-3xl font-bold text-gray-800 capitalize">
                  {sprintHealth.at_risk != null
                    ? (sprintHealth.at_risk ? 'At Risk' : 'Healthy')
                    : (sprintHealth.risk_level ?? '—')}
                </h2>
                {(sprintHealth.score ?? sprintHealth.risk_score) != null && (
                  <p className="text-xs text-gray-500 mt-2 font-medium">
                    Health score: {sprintHealth.score ?? sprintHealth.risk_score}
                  </p>
                )}
              </div>
            </div>

            {/* Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

              {/* Workload Distribution */}
              <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
                <h3 className="text-lg font-bold text-gray-800 mb-6">Workload Distribution</h3>
                {workload.length === 0 ? (
                  <p className="text-sm text-gray-400 text-center py-8">No workload data available.</p>
                ) : (
                  <div className="space-y-4">
                    {workload.map((member, i) => {
                      const barColors = ['bg-indigo-500', 'bg-blue-500', 'bg-purple-500', 'bg-green-500'];
                      return (
                        <div key={i}>
                          <div className="flex justify-between text-sm mb-1">
                            <span className="font-medium text-gray-700">{member.name ?? member.fullName ?? `Member ${i + 1}`}</span>
                            <span className="text-gray-500">{member.hours ?? 0} hrs</span>
                          </div>
                          <div className="w-full bg-gray-100 rounded-full h-2">
                            <div
                              className={`${barColors[i % barColors.length]} h-2 rounded-full`}
                              style={{ width: `${Math.round(((member.hours ?? 0) / maxHours) * 100)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* AI Insights */}
              <div className="bg-gray-900 p-6 rounded-xl border border-gray-700 shadow-sm text-white">
                <div className="flex items-center gap-3 mb-4">
                  <svg className="w-6 h-6 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                  <h3 className="text-lg font-bold">Analytics Agent Insights</h3>
                </div>
                <div className="space-y-4 text-sm text-gray-300">
                  {insights.length > 0 ? (
                    insights.slice(0, 2).map((ins, i) => {
                      const borderColors = ['border-l-yellow-400', 'border-l-green-400', 'border-l-red-400'];
                      const labelColors  = ['text-yellow-400', 'text-green-400', 'text-red-400'];
                      return (
                        <div key={i} className={`bg-gray-800 p-3 rounded border border-gray-700 border-l-4 ${borderColors[i % borderColors.length]}`}>
                          <span className={`font-bold block mb-1 ${labelColors[i % labelColors.length]}`}>
                            {ins.title ?? 'Insight'}
                          </span>
                          {ins.message}
                        </div>
                      );
                    })
                  ) : (
                    <>
                      <div className="bg-gray-800 p-3 rounded border border-gray-700 border-l-4 border-l-green-400">
                        <span className="font-bold text-green-400 block mb-1">No Issues Detected</span>
                        The analytics agent has not identified any blockers this sprint.
                      </div>
                      <div className="bg-gray-800 p-3 rounded border border-gray-700 border-l-4 border-l-indigo-400">
                        <span className="font-bold text-indigo-400 block mb-1">Awaiting Data</span>
                        More sprint activity will generate deeper insights.
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
};

export default HomeAnalyticsDashboard;
