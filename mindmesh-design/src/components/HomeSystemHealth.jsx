import React, { useState, useEffect, useCallback } from 'react';
import { RefreshCw, Database, Server, Mic, Brain, Monitor, CheckCircle2, XCircle } from 'lucide-react';
import { getHealth } from '../api/systemApi';

const SERVICE_META = {
  postgres:       { label: 'PostgreSQL Database', icon: Database, note: 'Users, projects, sprints & tasks' },
  mongodb:        { label: 'MongoDB',             icon: Server,   note: 'Meetings, drafts, chat & notifications' },
  meeting_agent:  { label: 'Meeting Agent (Whisper)', icon: Mic,  note: 'Audio transcription · :8001' },
  planning_agent: { label: 'Planning Agent (Gemini)', icon: Brain, note: 'Backlog extraction · :8002' },
};
const ORDER = ['postgres', 'mongodb', 'meeting_agent', 'planning_agent'];

const HomeSystemHealth = ({ onNavigate }) => {
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');
  const [updatedAt, setUpdatedAt] = useState(null);

  const fetchHealth = useCallback(async () => {
    try {
      const { data: res } = await getHealth();
      setData(res.data ?? res);
      setError('');
    } catch (err) {
      // A non-2xx still tells us the API is reachable; a network error means backend down
      setError(err.response ? '' : 'Backend unreachable — the API server appears to be down.');
      setData(err.response?.data?.data ?? null);
    } finally {
      setLoading(false);
      setUpdatedAt(new Date());
    }
  }, []);

  useEffect(() => {
    fetchHealth();
    const t = setInterval(fetchHealth, 15000);
    return () => clearInterval(t);
  }, [fetchHealth]);

  const services = data?.services ?? {};
  const overall  = error ? 'down' : (data?.overall ?? 'unknown');

  return (
    <div className="min-h-screen bg-gray-900 flex flex-col font-sans text-white">
      <header className="bg-gray-800 border-b border-gray-700 px-6 py-4 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-4">
          <button onClick={() => onNavigate('settings')} className="text-gray-400 hover:text-white font-medium text-sm">← Settings</button>
          <div className="h-6 w-px bg-gray-700" />
          <h1 className="text-xl font-bold">System Health</h1>
        </div>
        <div className="flex items-center gap-4">
          <span className={`flex items-center gap-2 px-3 py-1 rounded-full text-sm font-bold border ${
            overall === 'healthy' ? 'text-green-400 bg-green-400/10 border-green-400/30'
            : overall === 'degraded' ? 'text-yellow-400 bg-yellow-400/10 border-yellow-400/30'
            : 'text-red-400 bg-red-400/10 border-red-400/30'}`}>
            <span className={`w-2 h-2 rounded-full ${overall === 'healthy' ? 'bg-green-400 animate-pulse' : overall === 'degraded' ? 'bg-yellow-400' : 'bg-red-400'}`} />
            {overall === 'healthy' ? 'All systems operational' : overall === 'degraded' ? 'Degraded' : 'Offline'}
          </span>
          <button onClick={fetchHealth} className="p-2 hover:bg-gray-700 rounded-lg text-gray-300" title="Refresh">
            <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto p-6 mt-2">
        {error && (
          <div className="mb-6 p-4 bg-red-500/10 border border-red-500/30 rounded-xl text-red-300 text-sm">{error}</div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Frontend is always up if this renders */}
          <ServiceRow label="React SPA Frontend" note="This application" icon={<Monitor size={20} />} up />

          {ORDER.map((key) => {
            const meta = SERVICE_META[key];
            const svc = services[key];
            const up = svc?.status === 'up';
            return <ServiceRow key={key} label={meta.label} note={svc?.error ? `${meta.note} — ${svc.error}` : meta.note} icon={<meta.icon size={20} />} up={up} unknown={!svc && !error} />;
          })}
        </div>

        <p className="text-xs text-gray-500 mt-6">
          Auto-refreshes every 15s{updatedAt ? ` · last checked ${updatedAt.toLocaleTimeString()}` : ''}.
          AI agents show “down” when their Python services (:8001 / :8002) aren’t running.
        </p>
      </main>
    </div>
  );
};

const ServiceRow = ({ label, note, icon, up, unknown }) => (
  <div className="flex items-center justify-between bg-gray-800 p-4 rounded-xl border border-gray-700">
    <div className="flex items-center gap-3 min-w-0">
      <div className={`p-2 rounded-lg ${up ? 'bg-green-400/10 text-green-400' : unknown ? 'bg-gray-700 text-gray-400' : 'bg-red-400/10 text-red-400'}`}>
        {icon}
      </div>
      <div className="min-w-0">
        <p className="font-semibold truncate">{label}</p>
        <p className="text-xs text-gray-400 truncate">{note}</p>
      </div>
    </div>
    {unknown ? (
      <span className="text-gray-500 text-sm font-bold shrink-0">—</span>
    ) : up ? (
      <span className="flex items-center gap-1.5 text-green-400 text-sm font-bold shrink-0"><CheckCircle2 size={16} /> Up</span>
    ) : (
      <span className="flex items-center gap-1.5 text-red-400 text-sm font-bold shrink-0"><XCircle size={16} /> Down</span>
    )}
  </div>
);

export default HomeSystemHealth;
