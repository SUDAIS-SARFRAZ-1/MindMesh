import api from './axiosInstance';

export const getSprints      = (projectId)           => api.get(`/api/projects/${projectId}/sprints`);
export const getSprintTasks  = (sprintId)            => api.get(`/api/sprints/${sprintId}/tasks`);
export const createSprint    = (projectId, data)     => api.post(`/api/projects/${projectId}/sprints`, data);
export const updateSprint    = (sprintId, data)      => api.put(`/api/sprints/${sprintId}`, data);
export const deleteSprint    = (sprintId)            => api.delete(`/api/sprints/${sprintId}`);
