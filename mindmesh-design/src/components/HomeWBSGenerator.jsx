import React, { useState, useEffect, useRef } from 'react';
import { Download, Loader2, ZoomIn, ZoomOut, FileText, X } from 'lucide-react';
import html2canvas from 'html2canvas';
import { useProject } from '../context/ProjectContext';
import { getWBS } from '../api/projectApi';
import Sidebar from './Sidebar';

const EPIC_BORDER_COLORS = ['border-blue-500', 'border-indigo-600', 'border-green-500', 'border-purple-500', 'border-orange-500'];
const EPIC_LABEL_COLORS  = ['text-blue-500', 'text-indigo-600', 'text-green-500', 'text-purple-500', 'text-orange-500'];

const TASK_STATUS = {
  backlog:     { dot: 'bg-gray-400',   label: 'Backlog' },
  in_progress: { dot: 'bg-blue-500',   label: 'In Progress' },
  review:      { dot: 'bg-yellow-500', label: 'In Review' },
  done:        { dot: 'bg-green-500',  label: 'Done' },
};

const countTasks = (epic) => (epic.stories ?? []).reduce((s, st) => s + (st.tasks?.length ?? 0), 0);

const HomeWBSGenerator = ({ onNavigate }) => {
  const { activeProject } = useProject();

  const [epics, setEpics]               = useState([]);
  const [loading, setLoading]           = useState(false);
  const [selectedEpic, setSelectedEpic] = useState(null);
  const [exporting, setExporting]       = useState(false);
  const [zoom, setZoom]                 = useState(1);
  const diagramRef = useRef(null);

  useEffect(() => {
    if (!activeProject?.id) return;
    setLoading(true);
    getWBS(activeProject.id)
      .then(({ data }) => {
        const list = data.data ?? [];
        setEpics(list);
        setSelectedEpic(list[0] ?? null);
      })
      .catch(() => setEpics([]))
      .finally(() => setLoading(false));
  }, [activeProject?.id]);

  const stories      = selectedEpic?.stories ?? [];
  const totalStories = epics.reduce((s, e) => s + (e.stories?.length ?? 0), 0);
  const totalTasks   = epics.reduce((s, e) => s + countTasks(e), 0);
  const epicPoints   = stories.reduce((s, st) => s + (st.story_points ?? 0), 0);
  const epicTasks    = countTasks(selectedEpic ?? {});

  const handleExport = async () => {
    if (!diagramRef.current) return;
    setExporting(true);
    try {
      const canvas = await html2canvas(diagramRef.current, { backgroundColor: '#f3f4f6', scale: 2, useCORS: true });
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `${activeProject?.name || 'project'}-WBS.png`;
      a.click();
    } catch {
      /* export is best-effort */
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-gray-50 font-sans">
      <Sidebar activePage="home-meetings" onNavigate={onNavigate} />
      <div className="flex-1 ml-64 flex flex-col h-screen overflow-hidden">

        {/* Header */}
        <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between shadow-sm z-20">
          <div className="flex items-center gap-4">
            <button onClick={() => onNavigate('home-overview')} className="text-gray-500 hover:text-indigo-600 font-medium flex items-center gap-1 text-sm">
              ← Overview
            </button>
            <div className="h-6 w-px bg-gray-300" />
            <div>
              <h1 className="text-xl font-bold text-gray-800">WBS Diagram</h1>
              <p className="text-xs text-gray-500 mt-1">Project: {activeProject?.name ?? '…'}</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            {loading ? (
              <span className="flex items-center gap-2 px-3 py-1 bg-purple-50 text-purple-700 border border-purple-200 text-sm font-semibold rounded-full">
                <Loader2 size={14} className="animate-spin" /> Loading WBS…
              </span>
            ) : (
              <span className="px-3 py-1 bg-green-50 text-green-700 border border-green-200 text-sm font-semibold rounded-full">
                {epics.length} Epics · {totalStories} Stories · {totalTasks} Tasks
              </span>
            )}
            <button
              onClick={handleExport}
              disabled={exporting || epics.length === 0}
              className="bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 px-4 py-2 rounded-lg font-medium shadow-sm flex items-center gap-2 disabled:opacity-50"
            >
              {exporting ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
              {exporting ? 'Exporting…' : 'Export Image'}
            </button>
          </div>
        </header>

        <main className="flex-1 flex overflow-hidden relative">

          {/* Diagram Canvas */}
          <div className="flex-1 bg-gray-100 overflow-auto relative p-12" style={{ backgroundImage: 'radial-gradient(#e5e7eb 1px, transparent 1px)', backgroundSize: '20px 20px' }}>

            {/* Zoom controls */}
            <div className="absolute bottom-6 left-6 bg-white rounded-lg shadow-md border border-gray-200 p-2 flex items-center gap-2 z-10">
              <button onClick={() => setZoom((z) => Math.max(0.5, z - 0.1))} className="p-2 hover:bg-gray-100 rounded text-gray-600"><ZoomOut size={18} /></button>
              <span className="text-sm font-medium text-gray-500 px-2 border-r border-l border-gray-200 w-14 text-center">{Math.round(zoom * 100)}%</span>
              <button onClick={() => setZoom((z) => Math.min(1.5, z + 0.1))} className="p-2 hover:bg-gray-100 rounded text-gray-600"><ZoomIn size={18} /></button>
            </div>

            {loading ? (
              <div className="flex items-center justify-center h-64">
                <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
              </div>
            ) : epics.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-64 text-gray-400">
                <FileText size={40} className="mb-3" />
                <p className="text-lg font-medium">No work breakdown yet</p>
                <p className="text-sm mt-1">Upload a requirements document or meeting, then approve the backlog.</p>
              </div>
            ) : (
              <div ref={diagramRef} className="inline-block origin-top-left transition-transform" style={{ transform: `scale(${zoom})` }}>
                <div className="flex items-start gap-16 min-w-max p-4">

                  {/* Root */}
                  <div className="relative self-center">
                    <div className="bg-indigo-900 text-white w-60 p-4 rounded-xl shadow-lg border-2 border-indigo-500 z-10 relative">
                      <div className="text-xs text-indigo-300 font-bold uppercase tracking-wider mb-1">Root Project</div>
                      <h2 className="text-lg font-bold">{activeProject?.name ?? 'Project'}</h2>
                      <div className="mt-3 flex flex-wrap gap-2 text-xs">
                        <span className="px-2 py-1 bg-indigo-800 rounded">{epics.length} Epics</span>
                        <span className="px-2 py-1 bg-indigo-800 rounded">{totalTasks} Tasks</span>
                      </div>
                    </div>
                    <div className="absolute top-1/2 -right-16 w-16 h-0.5 bg-indigo-300" />
                  </div>

                  {/* Epics */}
                  <div className="flex flex-col gap-10 relative self-center before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:w-0.5 before:h-[70%] before:bg-indigo-300">
                    {epics.map((epic, i) => {
                      const isSel = (selectedEpic?.epic_id ?? selectedEpic?.id) === (epic.epic_id ?? epic.id);
                      const bc = EPIC_BORDER_COLORS[i % 5], lc = EPIC_LABEL_COLORS[i % 5];
                      return (
                        <div key={epic.epic_id ?? i} className="relative flex items-center gap-12">
                          <div className="absolute top-1/2 -left-12 w-12 h-0.5 bg-indigo-300" />
                          <div
                            onClick={() => setSelectedEpic(epic)}
                            className={`bg-white text-gray-800 w-60 p-4 rounded-xl shadow border-l-4 cursor-pointer z-10 transition-all ${bc} ${isSel ? 'ring-2 ring-offset-1 ring-indigo-300 bg-indigo-50' : 'hover:ring-1 hover:ring-indigo-300'}`}
                          >
                            <div className={`text-xs font-bold uppercase tracking-wider mb-1 ${lc}`}>Epic {i + 1}</div>
                            <h3 className={`font-bold ${isSel ? 'text-indigo-900' : ''}`}>{epic.title}</h3>
                            <div className="mt-2 flex gap-3 text-xs text-gray-500">
                              <span>{epic.stories?.length ?? 0} stories</span>
                              <span>{countTasks(epic)} tasks</span>
                            </div>
                          </div>
                          {isSel && <div className="absolute top-1/2 right-0 translate-x-full w-16 h-0.5 bg-indigo-300" />}
                        </div>
                      );
                    })}
                  </div>

                  {/* Stories + their Tasks (of the selected epic) */}
                  {selectedEpic && stories.length > 0 && (
                    <div className="flex flex-col gap-6 relative self-center before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:w-0.5 before:h-[85%] before:bg-indigo-300">
                      {stories.map((story, i) => (
                        <div key={story.story_id ?? i} className="relative flex items-center">
                          <div className="absolute top-1/2 -left-16 w-16 h-0.5 bg-indigo-300" />
                          <div className="bg-white text-gray-800 w-72 rounded-lg shadow-sm border border-gray-200 z-10 overflow-hidden">
                            <div className="p-3 border-b border-gray-100">
                              <div className="flex justify-between items-center mb-1">
                                <span className="text-[10px] text-gray-400 font-mono">US-{i + 1}</span>
                                <span className="text-[10px] px-1.5 py-0.5 bg-indigo-50 text-indigo-600 rounded font-bold">{story.story_points ?? 0} pts</span>
                              </div>
                              <p className="text-sm font-semibold leading-snug">{story.title}</p>
                            </div>
                            {/* Tasks under the story (the WBS leaves) */}
                            {(story.tasks ?? []).length > 0 ? (
                              <div className="divide-y divide-gray-50">
                                {story.tasks.map((task, ti) => {
                                  const ts = TASK_STATUS[task.status] ?? TASK_STATUS.backlog;
                                  return (
                                    <div key={task.task_id ?? ti} className="px-3 py-2 flex items-center gap-2 text-xs">
                                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${ts.dot}`} title={ts.label} />
                                      <span className="flex-1 text-gray-700 truncate">{task.title}</span>
                                      {task.estimated_hours != null && <span className="text-gray-400 shrink-0">{task.estimated_hours}h</span>}
                                    </div>
                                  );
                                })}
                              </div>
                            ) : (
                              <div className="px-3 py-2 text-[11px] text-gray-400 italic">No tasks</div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right detail panel */}
          <div className="w-96 bg-white border-l border-gray-200 shadow-xl z-20 flex flex-col">
            <div className="p-6 border-b border-gray-100 flex justify-between items-start">
              <div>
                <div className="text-xs font-bold text-indigo-600 tracking-wider uppercase mb-1">
                  {selectedEpic ? 'Epic Selected' : 'No Selection'}
                </div>
                <h2 className="text-xl font-bold text-gray-800">{selectedEpic?.title ?? 'Click an epic to inspect'}</h2>
              </div>
              {selectedEpic && (
                <button onClick={() => setSelectedEpic(null)} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
              )}
            </div>

            <div className="p-6 flex-1 overflow-y-auto space-y-6">
              {selectedEpic ? (
                <>
                  <div>
                    <h3 className="text-sm font-semibold text-gray-800 mb-2">Description</h3>
                    <p className="text-sm text-gray-600 leading-relaxed">
                      {selectedEpic.description || <span className="italic text-gray-400">No description provided.</span>}
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div className="bg-gray-50 p-3 rounded-lg border border-gray-100 text-center">
                      <span className="block text-xs text-gray-500 mb-1">Stories</span>
                      <span className="text-lg font-bold text-gray-800">{stories.length}</span>
                    </div>
                    <div className="bg-gray-50 p-3 rounded-lg border border-gray-100 text-center">
                      <span className="block text-xs text-gray-500 mb-1">Tasks</span>
                      <span className="text-lg font-bold text-gray-800">{epicTasks}</span>
                    </div>
                    <div className="bg-gray-50 p-3 rounded-lg border border-gray-100 text-center">
                      <span className="block text-xs text-gray-500 mb-1">Points</span>
                      <span className="text-lg font-bold text-gray-800">{epicPoints}</span>
                    </div>
                  </div>

                  {stories.length > 0 && (
                    <div>
                      <h3 className="text-sm font-semibold text-gray-800 mb-3">User Stories</h3>
                      <div className="space-y-2">
                        {stories.map((story, i) => (
                          <div key={i} className="bg-white border border-gray-200 p-2.5 rounded-lg text-sm">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-gray-700 truncate flex-1">{story.title}</span>
                              <span className="text-indigo-600 font-bold text-xs shrink-0">{story.story_points ?? 0} pts</span>
                            </div>
                            <p className="text-xs text-gray-400 mt-1">{story.tasks?.length ?? 0} tasks</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <p className="text-sm text-gray-400 italic text-center pt-8">Select an epic from the diagram to view its details.</p>
              )}
            </div>

            <div className="p-4 border-t border-gray-100 bg-gray-50">
              <button
                onClick={() => onNavigate('planning')}
                className="w-full bg-white border border-gray-300 hover:bg-gray-100 text-gray-800 font-semibold py-2 rounded-lg text-sm shadow-sm"
              >
                Open Sprint Board
              </button>
            </div>
          </div>

        </main>
      </div>
    </div>
  );
};

export default HomeWBSGenerator;
