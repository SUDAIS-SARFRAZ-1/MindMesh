// Tiny global toast bus. Works outside React (e.g. the axios interceptor) by
// emitting to subscribers. <ToastHost /> renders them as popup cards.

let listeners = [];
let counter = 0;

export const subscribeToasts = (fn) => {
  listeners.push(fn);
  return () => { listeners = listeners.filter((l) => l !== fn); };
};

const push = (type, message, opts = {}) => {
  if (!message) return;
  const t = { id: ++counter, type, message: String(message), duration: 5000, ...opts };
  listeners.forEach((l) => l(t));
  return t.id;
};

export const toast = {
  error:   (message, opts) => push('error', message, opts),
  success: (message, opts) => push('success', message, opts),
  info:    (message, opts) => push('info', message, opts),
  warning: (message, opts) => push('warning', message, opts),
};

export default toast;
