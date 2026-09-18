import api from './axiosInstance';

export const getDashboard = (projectId) => api.get(`/api/analytics/${projectId}/dashboard`);
export const getMetrics   = (projectId) => api.get(`/api/projects/${projectId}/metrics`);
export const getActivities= (projectId) => api.get(`/api/projects/${projectId}/activities`);
