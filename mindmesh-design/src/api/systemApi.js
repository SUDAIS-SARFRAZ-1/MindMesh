import api from './axiosInstance';

// Live health of Postgres, MongoDB, and the two AI agents
export const getHealth = () => api.get('/api/system/health');
