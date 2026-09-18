// Local user preferences (non-sensitive) persisted in localStorage.

const NOTIF_KEY = 'mm_notif_prefs';

// Notification types the backend can emit — each can be toggled off by the user.
export const NOTIF_TYPES = [
  { key: 'meeting_ready', label: 'Meeting analysis ready', desc: 'When the AI finishes processing a meeting recording' },
  { key: 'task_assigned', label: 'Task assigned to me',    desc: 'When a project manager assigns you a task' },
  { key: 'task_updated',  label: 'Task status updates',    desc: 'When a task you are involved in changes status' },
];

const DEFAULTS = { meeting_ready: true, task_assigned: true, task_updated: true };

export const loadNotifPrefs = () => {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(NOTIF_KEY) || '{}') };
  } catch {
    return { ...DEFAULTS };
  }
};

export const saveNotifPrefs = (prefs) => {
  try { localStorage.setItem(NOTIF_KEY, JSON.stringify(prefs)); } catch { /* ignore */ }
};
