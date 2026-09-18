import api from './axiosInstance';

const BASE = (projectId) => `/api/meetings/${projectId}`;

export const listMeetings     = (projectId)                    => api.get(BASE(projectId));
export const uploadAudio      = (projectId, formData)          => api.post(`${BASE(projectId)}/upload`, formData, { headers: { 'Content-Type': 'multipart/form-data' } });
export const uploadDocument   = (projectId, formData)          => api.post(`${BASE(projectId)}/upload-document`, formData, { headers: { 'Content-Type': 'multipart/form-data' } });
export const getMeetingStatus = (projectId, jobId)             => api.get(`${BASE(projectId)}/status/${jobId}`);
export const getDraft         = (draftId)                      => api.get(`/api/meetings/draft/${draftId}`);
export const updateDraft      = (draftId, body)                => api.put(`/api/meetings/draft/${draftId}`, body);
export const deleteDraft      = (draftId)                      => api.delete(`/api/meetings/draft/${draftId}`);
export const approveDraft     = (draftId)                      => api.post(`/api/meetings/draft/${draftId}/approve`);
