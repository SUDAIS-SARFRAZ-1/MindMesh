import React, { useState, useEffect, useRef } from 'react';
import { MessageSquare } from 'lucide-react';
import { useProject } from '../context/ProjectContext';
import { getSocket } from '../lib/socket';
import ChatDrawer from './ChatDrawer';

// Global team-chat launcher: a floating button available on every project
// workspace page. Tracks unread messages while the drawer is closed.
const FloatingChat = () => {
  const { activeProject } = useProject();
  const [open, setOpen]     = useState(false);
  const [unread, setUnread] = useState(0);
  const openRef = useRef(open);

  // Keep the ref in sync so the socket handler reads the latest open state
  useEffect(() => { openRef.current = open; }, [open]);

  // Reset when switching projects
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setOpen(false); setUnread(0); }, [activeProject?.id]);

  // Badge unread messages that arrive while the drawer is closed
  useEffect(() => {
    if (!activeProject?.id) return;
    const socket = getSocket();
    if (!socket) return;
    const handler = (msg) => {
      const pid = msg?.project_id ?? msg?.projectId;
      if (!openRef.current && (pid == null || String(pid) === String(activeProject.id))) {
        setUnread((u) => Math.min(u + 1, 99));
      }
    };
    socket.on('new_message', handler);
    return () => socket.off('new_message', handler);
  }, [activeProject?.id]);

  if (!activeProject) return null;

  return (
    <>
      {/* Launcher — hidden while the drawer is open so it never overlaps the
          drawer's Send/close controls in the bottom-right corner. */}
      {!open && (
        <button
          onClick={() => { setUnread(0); setOpen(true); }}
          aria-label="Open team chat"
          className="fixed bottom-6 right-6 z-[55] h-14 w-14 rounded-full bg-gradient-to-br from-indigo-600 to-purple-600 text-white shadow-xl shadow-indigo-400/40 flex items-center justify-center hover:scale-105 active:scale-95 transition-transform duration-200"
        >
          <MessageSquare size={22} />
          {unread > 0 && (
            <>
              <span className="absolute -top-0.5 -right-0.5 min-w-[20px] h-5 px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center border-2 border-white">
                {unread > 9 ? '9+' : unread}
              </span>
              <span className="absolute inset-0 rounded-full bg-indigo-500/40 animate-ping pointer-events-none" />
            </>
          )}
        </button>
      )}

      <ChatDrawer isOpen={open} onClose={() => setOpen(false)} />
    </>
  );
};

export default FloatingChat;
