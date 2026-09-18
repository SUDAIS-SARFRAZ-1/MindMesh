import api from './axiosInstance';

export const getNotifications = ()    => api.get('/api/notifications');
export const markAsRead       = (id)  => api.put(`/api/notifications/${id}/read`);
