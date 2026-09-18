import React from 'react';
import { Monitor, ShieldCheck, LogOut, Globe } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const getInitials = (name = '') =>
  name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2) || 'U';

// Parse a friendly browser/OS label from the UA string
const describeDevice = () => {
  const ua = navigator.userAgent;
  const browser = /Edg/.test(ua) ? 'Edge' : /Chrome/.test(ua) ? 'Chrome' : /Firefox/.test(ua) ? 'Firefox' : /Safari/.test(ua) ? 'Safari' : 'Browser';
  const os = /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : 'Unknown OS';
  return `${browser} on ${os}`;
};

const HomeActiveSessions = ({ onNavigate }) => {
  const { user, logout } = useAuth();
  const name = user?.fullName || user?.name || 'You';

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans">
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center gap-4 shadow-sm">
        <button onClick={() => onNavigate('settings')} className="text-gray-500 hover:text-indigo-600 font-medium text-sm">← Settings</button>
        <div className="h-6 w-px bg-gray-300" />
        <h1 className="text-xl font-bold text-gray-800">Active Session</h1>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto p-6 mt-2">
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 bg-gray-50/50 flex items-center justify-between">
            <h2 className="text-sm font-bold text-gray-700 uppercase tracking-wider">This Device</h2>
            <span className="flex items-center gap-1.5 text-xs font-bold text-green-600 bg-green-50 px-2.5 py-1 rounded-full border border-green-200">
              <ShieldCheck size={12} /> Current Session
            </span>
          </div>

          <div className="p-6 flex items-center gap-4">
            <div className="h-12 w-12 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
              <Monitor size={24} />
            </div>
            <div className="flex-1">
              <p className="font-bold text-gray-900">{describeDevice()}</p>
              <p className="text-sm text-gray-500 flex items-center gap-1.5 mt-0.5">
                <Globe size={13} /> Signed in as {user?.email}
              </p>
            </div>
            <div className="h-10 w-10 rounded-full bg-brand-purple text-white flex items-center justify-center text-xs font-bold">
              {getInitials(name)}
            </div>
          </div>

          <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-between">
            <p className="text-sm text-gray-500">Sign out of this device.</p>
            <button onClick={logout} className="flex items-center gap-2 px-4 py-2 bg-white border border-red-200 text-red-600 font-medium text-sm rounded-lg hover:bg-red-50 transition-colors">
              <LogOut size={15} /> Sign out
            </button>
          </div>
        </div>

        <p className="text-xs text-gray-400 mt-4 leading-relaxed">
          MindMesh uses a single stateless refresh token (httpOnly cookie), so sessions aren’t tracked per device.
          This shows your current session only — multi-device session management would require a server-side session store.
        </p>
      </main>
    </div>
  );
};

export default HomeActiveSessions;
