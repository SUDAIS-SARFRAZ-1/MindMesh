import React, { useState, useRef } from 'react';
import { Settings, LogOut, Mail, Calendar } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const getInitials = (name = '') =>
  name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2) || 'U';

/**
 * Avatar trigger that reveals a profile info card on hover (and click).
 * `children` is the trigger element (styled per context); `popoverClass`
 * positions the card (e.g. 'top-full right-0 mt-2' or 'left-full bottom-0 ml-3').
 */
const ProfileMenu = ({ onNavigate, popoverClass = 'top-full right-0 mt-2', children }) => {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const timer = useRef();

  const openNow  = () => { clearTimeout(timer.current); setOpen(true); };
  const closeSoon = () => { timer.current = setTimeout(() => setOpen(false), 160); };

  const name = user?.fullName || user?.name || 'User';
  const memberSince = user?.created_at
    ? new Date(user.created_at).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
    : null;

  return (
    <div
      className="relative"
      onMouseEnter={openNow}
      onMouseLeave={closeSoon}
      onClick={() => setOpen((o) => !o)}
    >
      {children}

      {open && (
        <div
          onMouseEnter={openNow}
          onMouseLeave={closeSoon}
          onClick={(e) => e.stopPropagation()}
          className={`absolute z-[80] w-64 bg-white rounded-xl shadow-2xl border border-neutral-200 overflow-hidden text-left animate-fade-in ${popoverClass}`}
        >
          {/* Identity */}
          <div className="p-4 flex items-center gap-3 border-b border-neutral-100 bg-neutral-50/60">
            <div className="h-11 w-11 rounded-full bg-brand-purple text-white flex items-center justify-center font-bold shrink-0">
              {getInitials(name)}
            </div>
            <div className="min-w-0">
              <p className="font-bold text-neutral-900 truncate">{name}</p>
              <p className="text-xs text-neutral-500 truncate flex items-center gap-1">
                <Mail size={11} className="shrink-0" /> {user?.email}
              </p>
            </div>
          </div>

          {memberSince && (
            <div className="px-4 py-2.5 text-xs text-neutral-400 flex items-center gap-1.5 border-b border-neutral-100">
              <Calendar size={12} /> Member since {memberSince}
            </div>
          )}

          {/* Actions */}
          <div className="p-1.5">
            <button
              onClick={() => { setOpen(false); onNavigate?.('settings'); }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-neutral-700 hover:bg-neutral-100 transition-colors"
            >
              <Settings size={16} /> Account Settings
            </button>
            <button
              onClick={logout}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50 transition-colors"
            >
              <LogOut size={16} /> Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProfileMenu;
