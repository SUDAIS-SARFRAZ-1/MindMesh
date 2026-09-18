import api from './axiosInstance';

export const getMessages = (projectId)          => api.get(`/api/messages/${projectId}`);
// Backend persists + emits socket 'new_message'
export const sendMessage = (projectId, content) => api.post(`/api/messages/${projectId}`, { content });
