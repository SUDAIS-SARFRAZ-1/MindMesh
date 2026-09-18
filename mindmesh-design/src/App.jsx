import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ProjectProvider, useProject } from './context/ProjectContext';
import { NotificationProvider } from './context/NotificationContext';

// Layout & Landing
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import Agents from './components/Agents';
import HowItWorks from './components/HowItWorks';
import Impact from './components/Impact';
import Team from './components/Team';
import Testimonials from './components/Testimonials';
import Footer from './components/Footer';
import Reveal from './components/Reveal';

// Auth
import Auth from './components/Auth';

// Global + canonical project screens
import Dashboard from './components/Dashboard';
import PlanningBoard from './components/PlanningBoard';
import FloatingChat from './components/FloatingChat';
import ToastHost from './components/ToastHost';
import AnalyticsDashboard from './components/AnalyticsDashboard';
import Settings from './components/Settings';
import Roadmap from './components/Roadmap';

// Project workspace screens
import HomeProjectSettings from './components/HomeProjectSettings';
import HomeMeetingWorkspace from './components/HomeMeetingWorkspace';
import HomeProjectOverview from './components/HomeProjectOverview';
import HomeTranscriptionView from './components/HomeTranscriptionView';
import HomeDocumentParser from './components/HomeDocumentParser';
import HomeRequirementReview from './components/HomeRequirementReview';
import HomeWBSGenerator from './components/HomeWBSGenerator';
import HomeSettingsPanel from './components/HomeSettingsPanel';
import HomeWBSExportModal from './components/HomeWBSExportModal';
import HomeRBACForm from './components/HomeRBACForm';
import HomeNotifications from './components/HomeNotifications';
import HomeActiveSessions from './components/HomeActiveSessions';
import HomeSystemHealth from './components/HomeSystemHealth';

// Modals
import CreateProjectModal from './components/CreateProjectModal';
import JoinProjectModal from './components/JoinProjectModal';

// ─── Map old screen names → URL paths (keeps existing components working) ───
const ROUTE_MAP = {
  landing:               '/',
  login:                 '/login',
  signup:                '/signup',
  dashboard:             '/dashboard',
  settings:              '/settings',
  // canonical project screens
  'home-overview':       '/home/overview',
  'home-meetings':       '/home/meetings',
  planning:              '/planning',
  analytics:             '/analytics',
  roadmap:               '/roadmap',
  'home-project-settings': '/home/project-settings',
  // retired screen-names → repointed to canonical screens
  meetings:              '/home/meetings',
  'project-settings':    '/home/project-settings',
  'home-planning':       '/planning',
  'home-analytics':      '/analytics',
  'home-roadmap-view':   '/roadmap',
  // meeting sub-flows
  'home-transcription':  '/home/transcription',
  'home-parser':         '/home/parser',
  'home-requirements':   '/home/requirements',
  'home-wbs':            '/home/wbs',
  'home-settings':       '/home/settings',
  'home-wbs-export':     '/home/wbs-export',
  'home-rbac':           '/home/rbac',
  'home-notifications':  '/home/notifications',
  'home-sessions':       '/home/sessions',
  'home-health':         '/home/health',
};

function useAppNavigate() {
  const navigate = useNavigate();
  return (screenOrPath) => navigate(ROUTE_MAP[screenOrPath] ?? screenOrPath);
}

// ─── Spinner ─────────────────────────────────────────────────────────────────
function Spinner() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-neutral-100">
      <div className="w-8 h-8 border-4 border-brand-blue border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

// ─── Route guards ─────────────────────────────────────────────────────────────
function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return <Spinner />;
  return isAuthenticated ? children : <Navigate to="/login" replace />;
}

function PublicOnlyRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return <Spinner />;
  return isAuthenticated ? <Navigate to="/dashboard" replace /> : children;
}

// Project workspace screens require an active project. On refresh the in-memory
// active project is lost, so we send the user back to pick one.
function RequireProject({ children }) {
  const { isAuthenticated, loading } = useAuth();
  const { activeProject } = useProject();
  if (loading) return <Spinner />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!activeProject)   return <Navigate to="/dashboard" replace />;
  return children;
}

// ─── Page components ─────────────────────────────────────────────────────────

function LandingPage() {
  const nav = useAppNavigate();
  return (
    <div className="min-h-screen bg-neutral-100 font-sans">
      <Navbar onNavigate={nav} />
      <main>
        <Hero onNavigate={nav} />
        <Reveal><Agents /></Reveal>
        <Reveal><HowItWorks /></Reveal>
        <Reveal><Impact /></Reveal>
        <Reveal><Testimonials /></Reveal>
        <Reveal><Team /></Reveal>
      </main>
      <Footer />
    </div>
  );
}

function DashboardPage() {
  const nav = useAppNavigate();
  const [activeModal, setActiveModal] = useState(null);
  return (
    <>
      <Dashboard
        onNavigate={nav}
        onOpenCreate={() => setActiveModal('create')}
        onOpenJoin={() => setActiveModal('join')}
      />
      {activeModal === 'create' && <CreateProjectModal onClose={() => setActiveModal(null)} />}
      {activeModal === 'join'   && <JoinProjectModal   onClose={() => setActiveModal(null)} />}
    </>
  );
}

// ─── All routes ───────────────────────────────────────────────────────────────
function AppRoutes() {
  const nav = useAppNavigate();

  return (
    <Routes>
      {/* Public */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/login"  element={<PublicOnlyRoute><Auth initialMode="login"  onBack={() => nav('landing')} /></PublicOnlyRoute>} />
      <Route path="/signup" element={<PublicOnlyRoute><Auth initialMode="signup" onBack={() => nav('landing')} /></PublicOnlyRoute>} />

      {/* ── Global (no project required) ── */}
      <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
      <Route path="/settings"  element={<ProtectedRoute><Settings onNavigate={nav} /></ProtectedRoute>} />
      <Route path="/home/notifications" element={<ProtectedRoute><HomeNotifications  onNavigate={nav} /></ProtectedRoute>} />
      <Route path="/home/sessions"      element={<ProtectedRoute><HomeActiveSessions onNavigate={nav} /></ProtectedRoute>} />
      <Route path="/home/health"        element={<ProtectedRoute><HomeSystemHealth   onNavigate={nav} /></ProtectedRoute>} />

      {/* ── Project workspace (requires an active project) ── */}
      <Route path="/home/overview"         element={<RequireProject><HomeProjectOverview   onNavigate={nav} /></RequireProject>} />
      <Route path="/home/meetings"         element={<RequireProject><HomeMeetingWorkspace  onNavigate={nav} /></RequireProject>} />
      <Route path="/planning"              element={<RequireProject><PlanningBoard         onNavigate={nav} /></RequireProject>} />
      <Route path="/roadmap"               element={<RequireProject><Roadmap              onNavigate={nav} /></RequireProject>} />
      <Route path="/analytics"             element={<RequireProject><AnalyticsDashboard    onNavigate={nav} /></RequireProject>} />
      <Route path="/home/project-settings" element={<RequireProject><HomeProjectSettings   onNavigate={nav} /></RequireProject>} />

      {/* Meeting Intelligence sub-flows (reached from within the meeting flow) */}
      <Route path="/home/transcription" element={<RequireProject><HomeTranscriptionView onNavigate={nav} /></RequireProject>} />
      <Route path="/home/parser"        element={<RequireProject><HomeDocumentParser    onNavigate={nav} /></RequireProject>} />
      <Route path="/home/requirements"  element={<RequireProject><HomeRequirementReview onNavigate={nav} /></RequireProject>} />
      <Route path="/home/wbs"           element={<RequireProject><HomeWBSGenerator      onNavigate={nav} /></RequireProject>} />
      <Route path="/home/wbs-export"    element={<RequireProject><HomeWBSExportModal    onNavigate={nav} /></RequireProject>} />
      <Route path="/home/rbac"          element={<RequireProject><HomeRBACForm          onNavigate={nav} /></RequireProject>} />
      <Route path="/home/settings"      element={<RequireProject><HomeSettingsPanel     onNavigate={nav} /></RequireProject>} />

      {/* Catch-all */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

// ─── Root ─────────────────────────────────────────────────────────────────────
export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <NotificationProvider>
          <ProjectProvider>
            <AppRoutes />
            <FloatingChat />
            <ToastHost />
          </ProjectProvider>
        </NotificationProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
