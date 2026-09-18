import React from 'react';
import { LayoutDashboard, Mic, Kanban, PieChart, Map, FolderKanban, ChevronLeft, Cog, Bell, Activity } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useProject } from '../context/ProjectContext';
import { useNotifications } from '../context/NotificationContext';
import ProfileMenu from './ProfileMenu';

const getInitials = (name = '') =>
  name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2) || 'P';

// Project-scoped workspace navigation (only shown when inside a project)
const PROJECT_ITEMS = [
  { id: 'home-overview', icon: LayoutDashboard, label: 'Overview' },
  { id: 'home-meetings', icon: Mic,             label: 'Meeting Intelligence' },
  { id: 'planning',      icon: Kanban,          label: 'Sprint Planning' },
  { id: 'roadmap',       icon: Map,             label: 'Roadmap' },
  { id: 'analytics',     icon: PieChart,        label: 'Analytics' },
];

// Global navigation (shown when not inside a project).
// Settings is intentionally omitted here — it lives in the profile menu at the bottom.
const GLOBAL_ITEMS = [
  { id: 'dashboard',         icon: FolderKanban, label: 'My Projects' },
  { id: 'home-notifications', icon: Bell,        label: 'Notifications', badge: true },
  { id: 'home-health',       icon: Activity,     label: 'System Health' },
];

const Sidebar = ({ activePage, onNavigate }) => {
  const { user } = useAuth();
  const { activeProject, selectProject } = useProject();
  const { unreadCount } = useNotifications();

  const inProject = !!activeProject;

  const goToProjects = () => {
    selectProject(null);          // leaving the project → back to global scope
    onNavigate('dashboard');
  };

  return (
    <aside className="w-64 bg-[#0A192F] h-screen fixed left-0 top-0 flex flex-col text-white shadow-2xl z-50">

      {/* ── Header ── */}
      {inProject ? (
        <div className="border-b border-white/10">
          <button
            onClick={goToProjects}
            className="w-full flex items-center gap-1.5 px-6 pt-4 pb-2 text-xs font-medium text-gray-400 hover:text-white transition-colors"
          >
            <ChevronLeft size={14} /> All Projects
          </button>
          <div className="flex items-center gap-2.5 px-6 pb-4">
            <div className="h-9 w-9 rounded-lg bg-brand-purple flex items-center justify-center text-sm font-bold shrink-0">
              {getInitials(activeProject.name)}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold leading-tight truncate">{activeProject.name}</p>
              <p className="text-[11px] text-gray-400">Project Workspace</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="h-16 flex items-center px-6 border-b border-white/10">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 bg-brand-purple rounded-lg flex items-center justify-center">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 2L2 7L12 12L22 7L12 2Z" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M2 17L12 22L22 17" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M2 12L12 17L22 12" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <span className="text-xl font-bold tracking-tight">MindMesh</span>
          </div>
        </div>
      )}

      {/* ── Navigation ── */}
      <nav className="flex-1 py-6 px-3 space-y-1 overflow-y-auto">
        {inProject ? (
          <>
            <p className="px-3 text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Workspace</p>
            {PROJECT_ITEMS.map((item) => (
              <NavButton key={item.id} item={item} activePage={activePage} onNavigate={onNavigate} />
            ))}
          </>
        ) : (
          <>
            <p className="px-3 text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Menu</p>
            {GLOBAL_ITEMS.map((item) => (
              <NavButton
                key={item.id}
                item={item}
                activePage={activePage}
                onNavigate={onNavigate}
                badgeCount={item.badge ? unreadCount : 0}
              />
            ))}
          </>
        )}
      </nav>

      {/* ── Bottom: project settings + profile ── */}
      <div className="p-3 border-t border-white/10 space-y-1">
        {inProject && (
          <button
            onClick={() => onNavigate('home-project-settings')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${activePage === 'home-project-settings' ? 'bg-white/10 text-white' : 'text-gray-400 hover:text-white hover:bg-white/5'}`}
          >
            <Cog size={18} />
            Project Settings
          </button>
        )}

        {/* Profile icon — hover for account info, Settings & Sign out */}
        <ProfileMenu onNavigate={onNavigate} popoverClass="left-full bottom-0 ml-3">
          <button className="w-full flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-white/5 transition-colors text-left">
            <div className="h-9 w-9 rounded-full bg-brand-purple flex items-center justify-center text-sm font-bold shrink-0">
              {getInitials(user?.fullName || user?.name || '')}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white truncate">{user?.fullName || user?.name || 'User'}</p>
              <p className="text-[11px] text-gray-400 truncate">{user?.email}</p>
            </div>
          </button>
        </ProfileMenu>
      </div>
    </aside>
  );
};

const NavButton = ({ item, activePage, onNavigate, badgeCount = 0 }) => (
  <button
    onClick={() => onNavigate(item.id)}
    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 group ${
      activePage === item.id
        ? 'bg-brand-blue text-white shadow-lg shadow-brand-blue/20'
        : 'text-gray-400 hover:text-white hover:bg-white/5'
    }`}
  >
    <item.icon size={18} className={`${activePage === item.id ? 'text-white' : 'text-gray-400 group-hover:text-white'}`} />
    <span className="flex-1 text-left">{item.label}</span>
    {badgeCount > 0 && (
      <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
        {badgeCount > 9 ? '9+' : badgeCount}
      </span>
    )}
  </button>
);

export default Sidebar;
