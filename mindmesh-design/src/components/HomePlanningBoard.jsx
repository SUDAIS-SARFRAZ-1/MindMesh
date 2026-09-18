import React, { useState, useEffect, useCallback } from 'react';
import { useProject } from '../context/ProjectContext';
import * as sprintApi from '../api/sprintApi';

const PRIORITY_BADGE = {
  high:   'bg-red-50 text-red-600',
  medium: 'bg-yellow-50 text-yellow-700',
  low:    'bg-gray-100 text-gray-500',
};

const getInitials = (name = '') =>
  name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2) || '?';

const daysLeft = (endDate) => {
  if (!endDate) return null;
  const diff = Math.ceil((new Date(endDate) - Date.now()) / 86400000);
  return diff > 0 ? diff : 0;
};

const STATUS_COLS = [
  { key: 'backlog',     label: 'Backlog',      badge: 'bg-gray-200 text-gray-600'      },
  { key: 'in_progress', label: 'In Progress',  badge: 'bg-blue-100 text-blue-700'      },
  { key: 'review',      label: 'In Review',    badge: 'bg-yellow-100 text-yellow-700'  },
  { key: 'done',        label: 'Done',         badge: 'bg-green-100 text-green-700'     },
];

const HomePlanningBoard = ({ onNavigate }) => {
  const { activeProject } = useProject();

  const [sprint, setSprint]   = useState(null);
  const [tasks, setTasks]     = useState([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!activeProject?.id) { onNavigate('dashboard'); return; }
    setLoading(true);
    try {
      const { data: sd } = await sprintApi.getSprints(activeProject.id);
      const sprints = sd.data ?? [];
      if (!sprints.length) { setSprint(null); setTasks([]); return; }
      const current = sprints[0];
      setSprint(current);
      const { data: td } = await sprintApi.getSprintTasks(current.sprint_id ?? current.id);
      setTasks(td.data ?? []);
    } catch {
      setTasks([]);
    } finally {
      setLoading(false);
    }
  }, [activeProject?.id, onNavigate]);

  useEffect(() => { load(); }, [load]);

  const tasksByStatus = (status) => tasks.filter((t) => t.status === status);

  const remaining = sprint ? daysLeft(sprint.end_date) : null;

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans">
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex flex-col md:flex-row md:items-center justify-between shadow-sm z-10 gap-4 md:gap-0">
        <div className="flex items-center gap-4">
          <button onClick={() => onNavigate('home-overview')} className="text-gray-500 hover:text-indigo-600 transition-colors font-medium flex items-center gap-1 text-sm">
            ← Back
          </button>
          <div className="h-6 w-px bg-gray-300" />
          <div>
            <h1 className="text-xl font-bold text-gray-800">
              {sprint?.name ?? (loading ? 'Loading…' : 'No Active Sprint')}
            </h1>
            {sprint?.start_date && sprint?.end_date && (
              <p className="text-xs text-gray-500 mt-1">
                {new Date(sprint.start_date).toLocaleDateString()} – {new Date(sprint.end_date).toLocaleDateString()}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-4">
          {remaining != null && (
            <div className="flex items-center gap-2 text-sm bg-indigo-50 text-indigo-700 px-3 py-1.5 rounded-lg border border-indigo-100 font-medium shadow-sm">
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" /></svg>
              {remaining} Day{remaining !== 1 ? 's' : ''} Remaining
            </div>
          )}
          <button className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg font-medium shadow-sm transition-colors text-sm">
            Complete Sprint
          </button>
        </div>
      </header>

      <main className="flex-1 overflow-x-auto p-6 flex gap-6">
        {loading ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : !sprint ? (
          <div className="flex-1 flex items-center justify-center text-gray-400 text-sm">
            No sprints found. Create a sprint first.
          </div>
        ) : (
          STATUS_COLS.map((col) => {
            const colTasks = tasksByStatus(col.key);
            return (
              <div key={col.key} className="w-80 flex-shrink-0 flex flex-col">
                <div className="flex items-center justify-between mb-4 px-1">
                  <h3 className="font-bold text-gray-700">{col.label}</h3>
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${col.badge}`}>
                    {colTasks.length}
                  </span>
                </div>
                <div className="flex flex-col gap-3">
                  {colTasks.length === 0 ? (
                    <p className="text-center text-sm text-gray-400 py-4">Empty</p>
                  ) : (
                    colTasks.map((task) => (
                      <div
                        key={task.task_id ?? task.id}
                        className={`bg-white p-4 rounded-xl shadow-sm border cursor-grab hover:border-indigo-400 ${col.key === 'in_progress' ? 'border-blue-300 ring-1 ring-blue-100' : 'border-gray-200'}`}
                      >
                        <div className="flex justify-between items-start mb-2">
                          <span className={`text-xs font-bold px-2 py-1 rounded capitalize ${PRIORITY_BADGE[task.priority] ?? PRIORITY_BADGE.low}`}>
                            {task.priority ?? 'Normal'}
                          </span>
                          <span className="text-[10px] text-gray-400 font-mono">
                            #{String(task.task_id ?? task.id).slice(0, 6)}
                          </span>
                        </div>
                        <h4 className="text-sm font-bold text-gray-800 mb-2">{task.title}</h4>
                        {task.status === 'in_progress' && (
                          <div className="w-full bg-gray-100 rounded-full h-1.5 mt-2 mb-3">
                            <div className="bg-blue-500 h-1.5 rounded-full" style={{ width: '60%' }} />
                          </div>
                        )}
                        <div className="flex items-center justify-between mt-2">
                          <span className="text-xs text-gray-500 font-medium">
                            {task.story_points != null ? `${task.story_points} pts` : task.estimated_hours ? `${task.estimated_hours}h` : ''}
                          </span>
                          {task.assignee_name ? (
                            <div className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 text-xs font-bold flex items-center justify-center">
                              {getInitials(task.assignee_name)}
                            </div>
                          ) : (
                            <span className="text-[10px] text-gray-400 font-bold bg-gray-100 px-1.5 py-0.5 rounded">
                              UNASSIGNED
                            </span>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })
        )}
      </main>
    </div>
  );
};

export default HomePlanningBoard;
