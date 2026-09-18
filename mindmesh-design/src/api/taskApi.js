import api from './axiosInstance';

export const getTask          = (taskId)            => api.get(`/api/tasks/${taskId}`);
export const updateTask       = (taskId, updates)   => api.patch(`/api/tasks/${taskId}`, updates);
export const deleteTask       = (taskId)            => api.delete(`/api/tasks/${taskId}`);

// Developer updates status → notifies PM via socket
export const updateTaskStatus = (taskId, status)    => api.put(`/api/tasks/${taskId}/status`, { status });
// PM assigns task → notifies developer via socket
export const assignTask       = (taskId, userId)    => api.put(`/api/tasks/${taskId}/assign`, { assigned_to: userId });

export const getComments      = (taskId)            => api.get(`/api/tasks/${taskId}/comments`);
export const addComment       = (taskId, content)   => api.post(`/api/tasks/${taskId}/comments`, { content });

export const createTask       = (projectId, data)   => api.post(`/api/projects/${projectId}/tasks`, data);
export const getProjectTasks  = (projectId, params) => api.get(`/api/projects/${projectId}/tasks`, { params });
export const getMyTasks       = (projectId)         => api.get(`/api/projects/${projectId}/tasks/my`);
