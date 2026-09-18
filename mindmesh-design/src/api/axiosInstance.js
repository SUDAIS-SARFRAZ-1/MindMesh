import axios from 'axios';
import { toast } from '../lib/toast';

// Access token lives in module memory — never persisted to localStorage
let _token = null;

// Endpoints whose errors are handled inline (we don't want a global popup for these)
const SILENT_PATHS = ['/api/auth/login', '/api/auth/register', '/api/auth/refresh'];

export const setAccessToken   = (token) => { _token = token; };
export const clearAccessToken = ()      => { _token = null; };
export const getAccessToken   = ()      => _token;

// No baseURL — callers pass the full path (e.g. /api/auth/login, /api/projects)
const api = axios.create({ withCredentials: true });

api.interceptors.request.use((config) => {
  if (_token) config.headers.Authorization = `Bearer ${_token}`;
  return config;
});

// On 401 → silently refresh via httpOnly cookie, retry once
let isRefreshing = false;
let failedQueue  = [];

const processQueue = (err, token = null) => {
  failedQueue.forEach((p) => (err ? p.reject(err) : p.resolve(token)));
  failedQueue = [];
};

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;

    if (error.response?.status === 401 && !original._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) =>
          failedQueue.push({ resolve, reject })
        ).then((token) => {
          original.headers.Authorization = `Bearer ${token}`;
          return api(original);
        });
      }

      original._retry = true;
      isRefreshing    = true;

      try {
        const { data } = await axios.post('/api/auth/refresh', {}, { withCredentials: true });
        const newToken  = data.data.accessToken;
        setAccessToken(newToken);
        processQueue(null, newToken);
        original.headers.Authorization = `Bearer ${newToken}`;
        return api(original);
      } catch (err) {
        processQueue(err, null);
        clearAccessToken();
        return Promise.reject(err);
      } finally {
        isRefreshing = false;
      }
    }

    // Global error popup for anything that wasn't silently refreshed.
    // Skips auth endpoints (handled inline) and explicit opt-outs (config.skipToast).
    const url = original?.url || '';
    const silent = original?.skipToast || SILENT_PATHS.some((p) => url.includes(p));
    if (!silent) {
      const msg = error.response?.data?.message
        || error.response?.data?.detail
        || (error.code === 'ERR_NETWORK' ? 'Cannot reach the server. Check your connection.' : null)
        || error.message
        || 'An unexpected error occurred.';
      toast.error(msg);
    }

    return Promise.reject(error);
  }
);

export default api;
