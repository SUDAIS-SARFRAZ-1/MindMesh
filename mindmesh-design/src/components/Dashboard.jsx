import React, { useState, useEffect } from 'react';
import {
  Search, Bell, Plus, Clock, FolderOpen, FolderKanban,
  Crown, Users, ArrowRight, Sparkles, LayoutGrid,
} from 'lucide-react';
import Sidebar from './Sidebar';
import NotificationDropdown from './NotificationDropdown';
import ProfileMenu from './ProfileMenu';
import { useAuth } from '../context/AuthContext';
import { useProject } from '../context/ProjectContext';
import { useNotifications } from '../context/NotificationContext';

const getInitials = (name = '') =>
  name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2) || '?';

// Deterministic gradient per project for the card header strip
const GRADIENTS = [
  'from-indigo-500 to-blue-500', 'from-purple-500 to-pink-500',
  'from-emerald-500 to-teal-500', 'from-orange-500 to-amber-500',
  'from-blue-500 to-cyan-500',    'from-rose-500 to-red-500',
  'from-violet-500 to-purple-500','from-teal-500 to-green-500',
];
const gradientFor = (key = '') =>
  GRADIENTS[[...String(key)].reduce((a, c) => a + c.charCodeAt(0), 0) % GRADIENTS.length];

const timeAgo = (dateStr) => {
  if (!dateStr) return '';
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1)   return 'just now';
  if (mins < 60)  return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs  < 24)  return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
};

const greeting = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
};

// Count-up hook
const useCountUp = (target, started, duration = 700) => {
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

const Dashboard = ({ onNavigate, onOpenCreate, onOpenJoin }) => {
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [search, setSearch]     = useState('');
  const [animated, setAnimated] = useState(false);
  const { user } = useAuth();
  const { projects, loadingProjects, fetchProjects, selectProject } = useProject();
  const { unreadCount } = useNotifications();

  const query = search.trim().toLowerCase();
  const filteredProjects = query
    ? projects.filter((p) =>
        (p.name || '').toLowerCase().includes(query) ||
        (p.description || '').toLowerCase().includes(query))
    : projects;

  useEffect(() => {
    selectProject(null);
    fetchProjects();
  }, [fetchProjects, selectProject]);

  useEffect(() => {
    if (!loadingProjects) requestAnimationFrame(() => setAnimated(true));
  }, [loadingProjects]);

  const handleOpenProject = (project) => { selectProject(project); onNavigate('home-overview'); };
  const handleProjectSettings = (e, project) => { e.stopPropagation(); selectProject(project); onNavigate('home-project-settings'); };

  const firstName = (user?.fullName || user?.name || '').split(' ')[0] || 'there';
  const userInitials = getInitials(user?.fullName || user?.name || '');

  // Real aggregate stats
  const totalProjects = projects.length;
  const managing = projects.filter((p) => p.my_role === 'PM').length;
  const teamSeats = projects.reduce((sum, p) => sum + (parseInt(p.member_count) || 0), 0);

  const projC = useCountUp(totalProjects, animated);
  const mgC   = useCountUp(managing, animated);
  const seatC = useCountUp(teamSeats, animated);

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar activePage="dashboard" onNavigate={onNavigate} />

      <div className="flex-1 ml-64">

        {/* ── Top bar ── */}
        <header className="h-16 bg-white border-b border-gray-200 flex justify-between items-center px-8 sticky top-0 z-30">
          <div className="text-sm text-gray-400">
            Workspaces / <span className="font-semibold text-gray-800">My Projects</span>
          </div>
          <div className="flex items-center gap-5">
            <div className="relative">
              <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text" value={search} onChange={(e) => setSearch(e.target.value)}
                placeholder="Search projects…"
                className="pl-9 pr-8 py-2 w-64 bg-slate-100 border border-transparent rounded-lg text-sm focus:outline-none focus:bg-white focus:border-indigo-300 transition-all"
              />
              {search && (
                <button onClick={() => setSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-lg leading-none">×</button>
              )}
            </div>

            <div className="relative">
              <button onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
                className="relative p-2 hover:bg-gray-100 rounded-full transition-colors">
                <Bell size={19} className="text-gray-500" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] bg-red-500 rounded-full border-2 border-white flex items-center justify-center text-[10px] text-white font-bold">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>
              {isNotificationsOpen && (
                <NotificationDropdown
                  onClose={() => setIsNotificationsOpen(false)}
                  onViewAll={() => { setIsNotificationsOpen(false); onNavigate('home-notifications'); }}
                />
              )}
            </div>

            <ProfileMenu onNavigate={onNavigate} popoverClass="top-full right-0 mt-2">
              <div className="h-9 w-9 rounded-full bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center text-white text-xs font-bold cursor-pointer hover:ring-2 hover:ring-indigo-300 transition-all">
                {userInitials}
              </div>
            </ProfileMenu>
          </div>
        </header>

        {/* ── Welcome hero ── */}
        <div className="relative overflow-hidden bg-gradient-to-br from-indigo-600 via-purple-600 to-violet-700 mx-8 mt-6 rounded-3xl px-8 py-7">
          <div className="absolute -top-10 -right-8 w-56 h-56 bg-white/5 rounded-full blur-3xl" />
          <div className="absolute bottom-0 left-1/3 w-40 h-40 bg-white/5 rounded-full blur-2xl" />

          <div className="relative flex items-center justify-between gap-6 flex-wrap">
            <div>
              <h1 className="text-2xl font-bold text-white">{greeting()}, {firstName} 👋</h1>
              <p className="text-indigo-200 text-sm mt-1">
                {totalProjects > 0
                  ? `You have ${totalProjects} project${totalProjects !== 1 ? 's' : ''}${managing > 0 ? ` · managing ${managing}` : ''}.`
                  : 'Create your first project to get started.'}
              </p>
            </div>
            <div className="flex gap-3">
              <button onClick={onOpenJoin}
                className="flex items-center gap-2 px-4 py-2.5 bg-white/15 hover:bg-white/25 backdrop-blur-sm text-white font-medium rounded-xl border border-white/20 transition-colors">
                Join with Code
              </button>
              <button onClick={onOpenCreate}
                className="flex items-center gap-2 px-4 py-2.5 bg-white text-indigo-600 font-bold rounded-xl hover:bg-indigo-50 transition-colors shadow-lg">
                <Plus size={18} /> New Project
              </button>
            </div>
          </div>

          {/* Stat strip */}
          {totalProjects > 0 && (
            <div className="relative mt-6 grid grid-cols-3 gap-3 max-w-md">
              {[
                { label: 'Projects',   value: projC, icon: <LayoutGrid size={15} /> },
                { label: 'You manage', value: mgC,   icon: <Crown size={15} /> },
                { label: 'Team seats', value: seatC, icon: <Users size={15} /> },
              ].map((s) => (
                <div key={s.label} className="bg-white/10 backdrop-blur-sm rounded-2xl px-4 py-3 border border-white/10">
                  <div className="flex items-center gap-1.5 text-indigo-200 text-xs mb-1">{s.icon} {s.label}</div>
                  <p className="text-2xl font-bold text-white tabular-nums">{s.value}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── Projects grid ── */}
        <main className="p-8">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg font-bold text-gray-800">Your Projects</h2>
            {totalProjects > 0 && <span className="text-sm text-gray-400">{filteredProjects.length} shown</span>}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">

            {/* Skeletons */}
            {loadingProjects && Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden animate-pulse">
                <div className="h-2 bg-gray-100" />
                <div className="p-5">
                  <div className="h-11 w-11 rounded-xl bg-gray-100 mb-4" />
                  <div className="h-5 w-3/4 bg-gray-100 rounded mb-2" />
                  <div className="h-4 w-1/2 bg-gray-100 rounded mb-6" />
                  <div className="h-8 bg-gray-100 rounded" />
                </div>
              </div>
            ))}

            {/* Project cards */}
            {!loadingProjects && filteredProjects.map((project, index) => {
              const grad = gradientFor(project.name || String(index));
              const memberCount = parseInt(project.member_count) || 0;
              const isPM = project.my_role === 'PM';
              return (
                <div key={project.id}
                  onClick={() => handleOpenProject(project)}
                  className={`bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-200 cursor-pointer group overflow-hidden ${animated ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}
                  style={{ transitionDelay: `${Math.min(index, 8) * 50}ms` }}
                >
                  {/* Gradient strip */}
                  <div className={`h-1.5 bg-gradient-to-r ${grad}`} />

                  <div className="p-5">
                    <div className="flex justify-between items-start mb-4">
                      <div className={`h-11 w-11 rounded-xl bg-gradient-to-br ${grad} flex items-center justify-center text-white font-bold shadow-sm`}>
                        {getInitials(project.name)}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {isPM && (
                          <span className="flex items-center gap-1 text-[10px] font-bold text-indigo-600 bg-indigo-50 px-2 py-1 rounded-full">
                            <Crown size={10} /> PM
                          </span>
                        )}
                        <button onClick={(e) => handleProjectSettings(e, project)}
                          className="text-gray-300 hover:text-indigo-500 p-1 rounded-lg hover:bg-gray-50 transition-colors opacity-0 group-hover:opacity-100"
                          title="Project Settings">
                          <ArrowRight size={16} />
                        </button>
                      </div>
                    </div>

                    <h3 className="text-base font-bold text-gray-900 mb-1 group-hover:text-indigo-600 transition-colors truncate">
                      {project.name}
                    </h3>
                    <p className="text-sm text-gray-400 mb-5 line-clamp-2 min-h-[40px]">
                      {project.description || 'No description provided.'}
                    </p>

                    <div className="flex items-center justify-between pt-4 border-t border-gray-50">
                      <span className="flex items-center gap-1.5 text-xs text-gray-500">
                        <Users size={13} className="text-gray-400" />
                        {memberCount || 1} member{(memberCount || 1) !== 1 ? 's' : ''}
                      </span>
                      <span className="flex items-center gap-1 text-xs text-gray-400">
                        <Clock size={12} /> {timeAgo(project.updatedAt || project.createdAt || project.created_at)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* New project tile */}
            {!loadingProjects && projects.length > 0 && !query && (
              <button onClick={onOpenCreate}
                className={`rounded-2xl border-2 border-dashed border-gray-200 hover:border-indigo-400 hover:bg-indigo-50/40 transition-all flex flex-col items-center justify-center py-10 text-gray-400 hover:text-indigo-500 group min-h-[200px] ${animated ? 'opacity-100' : 'opacity-0'}`}
                style={{ transitionDelay: `${Math.min(filteredProjects.length, 8) * 50}ms` }}>
                <div className="w-12 h-12 rounded-xl bg-gray-100 group-hover:bg-indigo-100 flex items-center justify-center mb-3 transition-colors">
                  <Plus size={22} />
                </div>
                <p className="font-semibold text-sm">New Project</p>
              </button>
            )}

            {/* No search matches */}
            {!loadingProjects && projects.length > 0 && filteredProjects.length === 0 && (
              <div className="col-span-full flex flex-col items-center justify-center py-20 text-center">
                <div className="h-16 w-16 rounded-2xl bg-gray-100 flex items-center justify-center mb-4">
                  <Search size={28} className="text-gray-400" />
                </div>
                <h3 className="text-lg font-semibold text-gray-700 mb-1">No projects match “{search}”</h3>
                <p className="text-gray-500 mb-4">Try a different name or clear the search.</p>
                <button onClick={() => setSearch('')} className="text-indigo-600 font-medium hover:underline">Clear search</button>
              </div>
            )}

            {/* Empty state */}
            {!loadingProjects && projects.length === 0 && (
              <div className="col-span-full flex flex-col items-center justify-center py-20 text-center">
                <div className="h-20 w-20 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center mb-5 shadow-lg shadow-indigo-200">
                  <Sparkles size={36} className="text-white" />
                </div>
                <h3 className="text-xl font-bold text-gray-800 mb-1">Start your first project</h3>
                <p className="text-gray-500 mb-6 max-w-sm">Create a project to upload meetings, generate sprints, and let the AI agents do the planning.</p>
                <div className="flex gap-3">
                  <button onClick={onOpenJoin}
                    className="flex items-center gap-2 px-5 py-2.5 bg-white border border-gray-200 text-gray-700 font-medium rounded-xl hover:bg-gray-50">
                    Join with Code
                  </button>
                  <button onClick={onOpenCreate}
                    className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 shadow-lg shadow-indigo-200">
                    <Plus size={16} /> Create Project
                  </button>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

export default Dashboard;
