import React from 'react';
import { Bell, CheckCircle, AlertTriangle, UserPlus, FileText, Mic, Check } from 'lucide-react';
import { useNotifications } from '../context/NotificationContext';

const TYPE_CONFIG = {
  meeting_ready: { Icon: Mic,           iconBg: 'bg-purple-100 text-purple-600'  },
  risk:          { Icon: AlertTriangle,  iconBg: 'bg-orange-100 text-orange-600' },
  task_assigned: { Icon: UserPlus,       iconBg: 'bg-blue-100 text-blue-600'     },
  system:        { Icon: CheckCircle,    iconBg: 'bg-green-100 text-green-600'   },
  default:       { Icon: FileText,       iconBg: 'bg-indigo-100 text-indigo-600' },
};

const timeAgo = (dateStr) => {
  if (!dateStr) return '';
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1)   return 'Just now';
  if (mins < 60)  return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs  < 24)  return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
};

const HomeNotifications = ({ onNavigate }) => {
  const { notifications, loading, markAsRead, markAllAsRead } = useNotifications();

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans">
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-4">
          <button
            onClick={() => onNavigate('home-overview')}
            className="text-gray-500 hover:text-indigo-600 font-medium flex items-center gap-1 text-sm"
          >
            ← Back
          </button>
          <div className="h-6 w-px bg-gray-300" />
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-gray-800">Notifications</h1>
            {notifications.length > 0 && (
              <span className="px-2 py-0.5 bg-indigo-600 text-white text-xs font-bold rounded-full">
                {notifications.length}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-2 px-3 py-1 bg-green-50 text-green-700 border border-green-200 text-xs font-bold rounded-full">
            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            Live · 30s refresh
          </span>
          {notifications.length > 0 && (
            <button
              onClick={markAllAsRead}
              className="flex items-center gap-1.5 text-xs text-indigo-600 font-bold hover:underline"
            >
              <Check size={14} />
              Mark all as read
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto p-6 mt-4">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="bg-gray-50 border-b border-gray-200 p-4 flex justify-between items-center">
            <h2 className="text-sm font-bold text-gray-700 uppercase tracking-wider">Unread Notifications</h2>
            <span className="text-xs text-gray-500">{notifications.length} unread</span>
          </div>

          <div className="divide-y divide-gray-100">
            {loading && notifications.length === 0 ? (
              <div className="p-12 flex flex-col items-center gap-3 text-gray-400">
                <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                <span className="text-sm">Loading…</span>
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-12 flex flex-col items-center gap-3 text-gray-400">
                <Bell size={40} className="text-gray-300" />
                <p className="text-sm font-medium">You're all caught up!</p>
                <p className="text-xs text-gray-400">New notifications will appear here automatically.</p>
              </div>
            ) : (
              notifications.map((n) => {
                const cfg = TYPE_CONFIG[n.type] ?? TYPE_CONFIG.default;
                const { Icon } = cfg;
                return (
                  <div
                    key={n._id}
                    className="p-4 bg-indigo-50/30 flex gap-4 hover:bg-gray-50 transition-colors"
                  >
                    {/* Unread dot */}
                    <div className="mt-1 w-2 h-2 rounded-full bg-indigo-600 flex-shrink-0" />

                    {/* Icon */}
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${cfg.iconBg}`}>
                      <Icon size={20} />
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-gray-800 font-medium leading-snug">
                        {n.message ?? n.text}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">{timeAgo(n.created_at)}</p>
                    </div>

                    {/* Mark as read */}
                    <button
                      onClick={() => markAsRead(n._id)}
                      title="Mark as read"
                      className="shrink-0 p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                    >
                      <Check size={16} />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default HomeNotifications;
