import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import * as notificationApi from '../api/notificationApi';
import { useAuth } from './AuthContext';
import { getSocket } from '../lib/socket';
import { loadNotifPrefs, saveNotifPrefs } from '../lib/settings';

const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [items, setItems]       = useState([]);   // raw notifications from backend/socket
  const [loading, setLoading]   = useState(false);
  const [notifPrefs, setNotifPrefs] = useState(loadNotifPrefs);

  const fetchNotifications = useCallback(async () => {
    try {
      const { data } = await notificationApi.getNotifications();
      setItems(data.data ?? []);
    } catch {
      // silently fail — don't break the app over notifications
    }
  }, []);

  // Fetch on login + poll every 30s as a fallback
  useEffect(() => {
    if (!isAuthenticated) { setItems([]); return; }
    setLoading(true);
    fetchNotifications().finally(() => setLoading(false));
    const interval = setInterval(fetchNotifications, 30_000);
    return () => clearInterval(interval);
  }, [isAuthenticated, fetchNotifications]);

  // Real-time push via socket 'notification' event
  useEffect(() => {
    if (!isAuthenticated) return;
    const socket = getSocket();
    if (!socket) return;
    const handler = (payload) => {
      setItems((prev) => [
        { _id: `rt-${Date.now()}`, created_at: new Date().toISOString(), read: false, ...payload },
        ...prev,
      ]);
    };
    socket.on('notification', handler);
    return () => socket.off('notification', handler);
  }, [isAuthenticated]);

  // Respect user preferences — hide notification types the user turned off
  const notifications = useMemo(
    () => items.filter((n) => !n.type || notifPrefs[n.type] !== false),
    [items, notifPrefs]
  );

  const updateNotifPref = useCallback((key, value) => {
    setNotifPrefs((prev) => {
      const next = { ...prev, [key]: value };
      saveNotifPrefs(next);
      return next;
    });
  }, []);

  const markAsRead = useCallback(async (id) => {
    if (String(id).startsWith('rt-')) {
      setItems((prev) => prev.filter((n) => n._id !== id));
      return;
    }
    try {
      await notificationApi.markAsRead(id);
      setItems((prev) => prev.filter((n) => n._id !== id));
    } catch { /* ignore */ }
  }, []);

  const markAllAsRead = useCallback(async () => {
    const ids = items.map((n) => n._id).filter((id) => !String(id).startsWith('rt-'));
    await Promise.allSettled(ids.map(notificationApi.markAsRead));
    setItems([]);
  }, [items]);

  return (
    <NotificationContext.Provider value={{
      notifications,
      unreadCount: notifications.length,
      loading,
      notifPrefs,
      updateNotifPref,
      fetchNotifications,
      markAsRead,
      markAllAsRead,
    }}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error('useNotifications must be used inside NotificationProvider');
  return ctx;
}
