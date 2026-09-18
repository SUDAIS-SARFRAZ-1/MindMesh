import api from './axiosInstance';

export const getEpics   = (projectId)        => api.get(`/api/projects/${projectId}/epics`);
export const createEpic = (projectId, data)  => api.post(`/api/projects/${projectId}/epics`, data);
