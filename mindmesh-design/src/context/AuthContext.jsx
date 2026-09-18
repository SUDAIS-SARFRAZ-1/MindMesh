import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import api, { setAccessToken, clearAccessToken } from '../api/axiosInstance';
import { connectSocket, disconnectSocket } from '../lib/socket';
import { normalizeUser } from '../lib/normalize';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null);
  const [loading, setLoading] = useState(true);

  // Open a single socket connection whenever we have a token + user
  const openSocket = (token) => { if (token) connectSocket(token); };

  // Restore session via the httpOnly refreshToken cookie
  useEffect(() => {
    const restore = async () => {
      try {
        const { data } = await axios.post('/api/auth/refresh', {}, { withCredentials: true });
        setAccessToken(data.data.accessToken);
        const me = await api.get('/api/auth/me');
        setUser(normalizeUser(me.data.data ?? me.data));
        openSocket(data.data.accessToken);
      } catch {
        clearAccessToken();
      } finally {
        setLoading(false);
      }
    };
    restore();
    return () => disconnectSocket();
  }, []);

  // POST /api/auth/register — body { fullName, email, password }
  const register = useCallback(async ({ fullName, email, password }) => {
    const { data } = await api.post('/api/auth/register', { fullName, email, password });
    setAccessToken(data.data.accessToken);
    setUser(normalizeUser(data.data.user));
    openSocket(data.data.accessToken);
  }, []);

  // POST /api/auth/login
  const login = useCallback(async ({ email, password }) => {
    const { data } = await api.post('/api/auth/login', { email, password });
    setAccessToken(data.data.accessToken);
    setUser(normalizeUser(data.data.user));
    openSocket(data.data.accessToken);
  }, []);

  // PUT /api/auth/profile
  const updateProfile = useCallback(async ({ fullName, email }) => {
    const { data } = await api.put('/api/auth/profile', { fullName, email });
    setUser((prev) => normalizeUser({ ...prev, ...(data.data ?? data) }));
  }, []);

  // PUT /api/auth/password
  const changePassword = useCallback(async ({ currentPassword, newPassword }) => {
    await api.put('/api/auth/password', { currentPassword, newPassword });
  }, []);

  // POST /api/auth/logout
  const logout = useCallback(async () => {
    try { await api.post('/api/auth/logout'); } catch { /* clear locally regardless */ }
    clearAccessToken();
    disconnectSocket();
    setUser(null);
  }, []);

  // DELETE /api/auth/me — permanently delete the account, then log out locally
  const deleteAccount = useCallback(async () => {
    await api.delete('/api/auth/me');
    clearAccessToken();
    disconnectSocket();
    setUser(null);
  }, []);

  // After OAuth redirect: backend sets a short-lived JS-readable 'oauth_token' cookie
  const consumeOAuthToken = useCallback(async (token) => {
    setAccessToken(token);
    const me = await api.get('/api/auth/me');
    setUser(normalizeUser(me.data.data ?? me.data));
    openSocket(token);
  }, []);

  return (
    <AuthContext.Provider value={{
      user,
      loading,
      isAuthenticated: !!user,
      register,
      login,
      logout,
      updateProfile,
      changePassword,
      deleteAccount,
      consumeOAuthToken,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
