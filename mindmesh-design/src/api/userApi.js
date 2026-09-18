import api from './axiosInstance';

// Search registered MindMesh users by email/name (min 2 chars)
export const searchUsers = (q) => api.get('/api/users/search', { params: { q } });
