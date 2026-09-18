import React, { useState, useEffect, useRef, useCallback } from 'react';
import { X, Send, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useProject } from '../context/ProjectContext';
import * as chatApi from '../api/chatApi';
import { getSocket, joinProjectRoom } from '../lib/socket';

const getInitials = (name = '') =>
  name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2) || '?';

const AVATAR_COLORS = [
  'bg-indigo-500', 'bg-blue-500', 'bg-purple-500',
  'bg-emerald-500', 'bg-orange-500', 'bg-pink-500', 'bg-teal-500',
];
const colorForUser = (id = '') =>
  AVATAR_COLORS[[...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR_COLORS.length];

const formatTime = (ts) => {
  if (!ts) return '';
  const d = new Date(ts);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

// Group messages by calendar day for date separators
const dayLabel = (ts) => {
  if (!ts) return '';
  const d = new Date(ts); const today = new Date();
  const yest = new Date(); yest.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yest.toDateString()) return 'Yesterday';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

const ChatDrawer = ({ isOpen, onClose }) => {
  const { user } = useAuth();
  const { activeProject } = useProject();

  const [messages, setMessages] = useState([]);
  const [text, setText]         = useState('');
  const [sending, setSending]   = useState(false);
  const [error, setError]       = useState('');
  const bottomRef               = useRef(null);

  // Append a message, de-duping by _id (socket echoes may overlap REST replies)
  const appendMessage = useCallback((msg) => {
    if (!msg) return;
    setMessages((prev) =>
      prev.some((m) => m._id && m._id === msg._id) ? prev : [...prev, msg]
    );
  }, []);

  // ── Initial history load when opened ───────────────────────────────────────
  useEffect(() => {
    if (!isOpen || !activeProject?.id) return;
    let cancelled = false;
    chatApi.getMessages(activeProject.id)
      .then(({ data }) => { if (!cancelled) setMessages(data.data ?? []); })
      .catch(() => { /* silent */ });
    return () => { cancelled = true; };
  }, [isOpen, activeProject?.id]);

  // ── Real-time: subscribe to socket 'new_message' for this project ──────────
  useEffect(() => {
    if (!activeProject?.id) return;
    const socket = getSocket();
    if (!socket) return;

    joinProjectRoom(activeProject.id);

    const handler = (msg) => {
      const pid = msg.project_id ?? msg.projectId;
      // Only accept messages for the active project (server may broadcast per-room already)
      if (pid == null || String(pid) === String(activeProject.id)) appendMessage(msg);
    };

    socket.on('new_message', handler);
    return () => socket.off('new_message', handler);
  }, [activeProject?.id, appendMessage]);

  // Auto-scroll to latest message
  useEffect(() => {
    if (isOpen) bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen]);

  // ── Send message (REST persists + emits socket new_message) ────────────────
  const handleSend = async () => {
    const trimmed = text.trim();
    if (!trimmed || !activeProject?.id) return;
    setError('');
    setSending(true);
    setText('');
    try {
      const { data } = await chatApi.sendMessage(activeProject.id, trimmed);
      // Optimistically render our own message; socket echo is de-duped by _id
      appendMessage(data.data);
    } catch (err) {
      setText(trimmed); // restore on failure
      setError(err.response?.data?.message || 'Failed to send. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  const myUserId = user?.id ?? user?.userId ?? '';

  let lastDay = null;

  return (
    <>
      {/* Overlay */}
      <div
        onClick={onClose}
        className={`fixed inset-0 bg-slate-900/30 backdrop-blur-[2px] z-[60] transition-opacity duration-300 ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
      />

      <div className={`fixed inset-y-0 right-0 w-[92vw] max-w-md bg-slate-50 shadow-2xl transform transition-transform duration-300 ease-out z-[62] flex flex-col ${isOpen ? 'translate-x-0' : 'translate-x-full'}`}>

        {/* ── Header ── */}
        <div className="bg-gradient-to-br from-indigo-600 to-purple-600 px-5 py-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-white/15 backdrop-blur-sm flex items-center justify-center">
              <Users size={20} className="text-white" />
            </div>
            <div>
              <h2 className="font-bold text-white leading-tight">Team Chat</h2>
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse" />
                <span className="text-xs text-indigo-100 truncate max-w-[180px]">
                  {activeProject?.name || 'No project selected'}
                </span>
              </div>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/15 rounded-lg text-white/80 hover:text-white transition-colors">
            <X size={20} />
          </button>
        </div>

        {/* ── Messages ── */}
        <div className="flex-1 overflow-y-auto px-4 py-5 space-y-1">
          {!activeProject?.id ? (
            <EmptyState text="Open a project to start chatting." />
          ) : messages.length === 0 ? (
            <EmptyState text="No messages yet. Say hello! 👋" />
          ) : (
            messages.map((msg) => {
              const senderId = msg.sender_id ?? msg.user_id ?? msg.sender ?? '';
              const senderName = msg.sender_name ?? msg.full_name ?? msg.fullName ?? msg.name ?? 'Team Member';
              const isMe = senderId === myUserId;
              const isSystem = msg.type === 'system' || msg.is_system;
              const ts = msg.timestamp ?? msg.created_at;

              // Day separator
              const thisDay = dayLabel(ts);
              const showDay = thisDay && thisDay !== lastDay;
              lastDay = thisDay;

              return (
                <React.Fragment key={msg._id}>
                  {showDay && (
                    <div className="flex items-center gap-3 my-4">
                      <div className="flex-1 h-px bg-slate-200" />
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">{thisDay}</span>
                      <div className="flex-1 h-px bg-slate-200" />
                    </div>
                  )}

                  <div className={`flex gap-2.5 mb-3 ${isMe ? 'flex-row-reverse' : ''}`}>
                    <div className={`h-8 w-8 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 text-white shadow-sm ${
                      isSystem ? 'bg-amber-500' : isMe ? 'bg-indigo-600' : colorForUser(String(senderId))}`}>
                      {isSystem ? 'AI' : getInitials(senderName)}
                    </div>
                    <div className={`flex flex-col max-w-[78%] ${isMe ? 'items-end' : 'items-start'}`}>
                      {!isMe && (
                        <span className="text-[11px] font-bold text-slate-600 mb-0.5 px-1">
                          {isSystem ? 'AI Agent' : senderName}
                        </span>
                      )}
                      <div className={`px-3.5 py-2 rounded-2xl text-sm leading-relaxed shadow-sm ${
                        isMe
                          ? 'bg-indigo-600 text-white rounded-br-md'
                          : isSystem
                            ? 'bg-amber-50 border border-amber-200 text-amber-800 rounded-bl-md'
                            : 'bg-white text-slate-700 border border-slate-100 rounded-bl-md'
                      }`}>
                        {msg.content ?? msg.text ?? msg.message}
                      </div>
                      <span className="text-[10px] text-slate-400 mt-0.5 px-1">{formatTime(ts)}</span>
                    </div>
                  </div>
                </React.Fragment>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {/* Error */}
        {error && (
          <p className="px-4 py-2 text-xs text-red-600 bg-red-50 border-t border-red-100">{error}</p>
        )}

        {/* ── Input ── */}
        <div className="p-3 border-t border-slate-200 bg-white shrink-0">
          <div className="relative flex items-end gap-2">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={sending || !activeProject?.id}
              placeholder={activeProject?.id ? 'Type a message…' : 'Select a project first'}
              className="flex-1 pl-4 pr-4 py-3 bg-slate-100 border border-transparent rounded-2xl text-sm focus:ring-2 focus:ring-indigo-400/30 focus:bg-white focus:border-indigo-200 transition-all outline-none disabled:opacity-50"
            />
            <button
              onClick={handleSend}
              disabled={sending || !text.trim() || !activeProject?.id}
              className="h-11 w-11 shrink-0 bg-gradient-to-br from-indigo-600 to-purple-600 text-white rounded-2xl flex items-center justify-center hover:scale-105 active:scale-95 transition-transform shadow-md shadow-indigo-200 disabled:opacity-40 disabled:scale-100"
            >
              <Send size={17} />
            </button>
          </div>
        </div>

      </div>
    </>
  );
};

const EmptyState = ({ text }) => (
  <div className="flex flex-col items-center justify-center h-full text-center px-6">
    <div className="h-14 w-14 rounded-2xl bg-indigo-50 flex items-center justify-center text-indigo-300 mb-3">
      <Users size={28} />
    </div>
    <p className="text-sm text-slate-400">{text}</p>
  </div>
);

export default ChatDrawer;
