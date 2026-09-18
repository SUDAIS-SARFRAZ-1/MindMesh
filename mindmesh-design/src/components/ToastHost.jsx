import React, { useState, useEffect, useCallback } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { subscribeToasts } from '../lib/toast';

const STYLE = {
  error:   { icon: XCircle,       ring: 'border-red-200',     bar: 'bg-red-500',     iconClr: 'text-red-500',     title: 'Something went wrong' },
  warning: { icon: AlertTriangle, ring: 'border-amber-200',   bar: 'bg-amber-500',   iconClr: 'text-amber-500',   title: 'Heads up' },
  success: { icon: CheckCircle2,  ring: 'border-emerald-200', bar: 'bg-emerald-500', iconClr: 'text-emerald-500', title: 'Success' },
  info:    { icon: Info,          ring: 'border-indigo-200',  bar: 'bg-indigo-500',  iconClr: 'text-indigo-500',  title: 'Notice' },
};

const ToastCard = ({ toast, onDismiss }) => {
  const [leaving, setLeaving] = useState(false);
  const s = STYLE[toast.type] ?? STYLE.info;
  const Icon = s.icon;

  const dismiss = useCallback(() => {
    setLeaving(true);
    setTimeout(() => onDismiss(toast.id), 220);
  }, [toast.id, onDismiss]);

  useEffect(() => {
    if (!toast.duration) return;
    const t = setTimeout(dismiss, toast.duration);
    return () => clearTimeout(t);
  }, [toast.duration, dismiss]);

  return (
    <div
      className={`relative w-80 bg-white rounded-xl border ${s.ring} shadow-xl overflow-hidden pointer-events-auto transition-all duration-200 ${
        leaving ? 'opacity-0 translate-x-4' : 'opacity-100 translate-x-0 animate-fade-in'
      }`}
      role="alert"
    >
      <div className={`absolute left-0 top-0 bottom-0 w-1 ${s.bar}`} />
      <div className="flex items-start gap-3 p-4 pl-5">
        <Icon size={20} className={`${s.iconClr} shrink-0 mt-0.5`} />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-gray-800">{toast.title || s.title}</p>
          <p className="text-sm text-gray-500 mt-0.5 break-words leading-snug">{toast.message}</p>
        </div>
        <button onClick={dismiss} className="text-gray-300 hover:text-gray-500 shrink-0 -mt-0.5">
          <X size={16} />
        </button>
      </div>
    </div>
  );
};

const ToastHost = () => {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    return subscribeToasts((t) => {
      setToasts((prev) => {
        // Collapse duplicate consecutive messages
        if (prev.some((p) => p.message === t.message && p.type === t.type)) return prev;
        return [...prev.slice(-3), t]; // cap at 4 visible
      });
    });
  }, []);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-5 right-5 z-[100] flex flex-col gap-3 pointer-events-none">
      {toasts.map((t) => (
        <ToastCard key={t.id} toast={t} onDismiss={dismiss} />
      ))}
    </div>
  );
};

export default ToastHost;
