import React from 'react';
import { Bell, CheckCircle, AlertTriangle, UserPlus, FileText, Mic } from 'lucide-react';
import { useNotifications } from '../context/NotificationContext';

const TYPE_CONFIG = {
  meeting_ready:  { Icon: Mic,           bg: 'bg-blue-50',   color: 'text-brand-blue'   },
  risk:           { Icon: AlertTriangle,  bg: 'bg-orange-50', color: 'text-orange-600'   },
  task_assigned:  { Icon: UserPlus,       bg: 'bg-purple-50', color: 'text-purple-600'   },
  system:         { Icon: CheckCircle,    bg: 'bg-green-50',  color: 'text-green-600'    },
  default:        { Icon: FileText,       bg: 'bg-blue-50',   color: 'text-brand-blue'   },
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

const NotificationDropdown = ({ onClose, onViewAll }) => {
  const { notifications, loading, markAsRead, markAllAsRead } = useNotifications();

  const handleMarkAll = async () => {
    await markAllAsRead();
  };

  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} />

      <div className="absolute right-0 top-12 w-96 bg-white rounded-xl shadow-2xl border border-neutral-200 z-50 overflow-hidden animate-fade-in-up origin-top-right">

        {/* Header */}
        <div className="px-5 py-4 border-b border-neutral-100 flex justify-between items-center bg-neutral-50/50">
          <div className="flex items-center gap-2">
            <h3 className="font-bold text-neutral-900">Notifications</h3>
            {notifications.length > 0 && (
              <span className="px-2 py-0.5 bg-brand-blue text-white text-xs font-bold rounded-full">
                {notifications.length}
              </span>
            )}
          </div>
          {notifications.length > 0 && (
            <span
              onClick={handleMarkAll}
              className="text-xs font-medium text-brand-blue cursor-pointer hover:underline"
            >
              Mark all as read
            </span>
          )}
        </div>

        {/* List */}
        <div className="max-h-[400px] overflow-y-auto">
          {loading && notifications.length === 0 ? (
            <div className="p-8 text-center">
              <div className="w-5 h-5 border-2 border-brand-blue border-t-transparent rounded-full animate-spin mx-auto" />
            </div>
          ) : notifications.length === 0 ? (
            <div className="p-8 text-center">
              <Bell size={32} className="text-neutral-300 mx-auto mb-2" />
              <p className="text-sm text-neutral-500">You're all caught up!</p>
            </div>
          ) : (
            notifications.map((item) => {
              const cfg = TYPE_CONFIG[item.type] ?? TYPE_CONFIG.default;
              const { Icon } = cfg;
              return (
                <div
                  key={item._id}
                  onClick={() => markAsRead(item._id)}
                  className="p-4 border-b border-neutral-50 hover:bg-neutral-50 transition-colors cursor-pointer flex gap-3 bg-blue-50/30"
                >
                  <div className={`w-10 h-10 rounded-full ${cfg.bg} flex items-center justify-center shrink-0 border border-white shadow-sm`}>
                    <Icon size={16} className={cfg.color} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-start mb-1">
                      <p className="text-sm font-bold text-neutral-900 leading-snug pr-2">
                        {item.title ?? item.type?.replace(/_/g, ' ')}
                      </p>
                      <span className="text-[10px] text-neutral-400 whitespace-nowrap">{timeAgo(item.created_at)}</span>
                    </div>
                    <p className="text-xs text-neutral-500 leading-relaxed line-clamp-2">
                      {item.message ?? item.text}
                    </p>
                  </div>
                  <div className="w-2 h-2 rounded-full bg-brand-blue mt-1.5 shrink-0" />
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-3 text-center border-t border-neutral-100 bg-white">
          <button
            onClick={() => { onClose(); onViewAll?.(); }}
            className="text-xs font-bold text-neutral-500 hover:text-brand-purple transition-colors"
          >
            View All Notifications
          </button>
        </div>

      </div>
    </>
  );
};

export default NotificationDropdown;
