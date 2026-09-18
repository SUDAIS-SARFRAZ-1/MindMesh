import api from './axiosInstance';

const BASE = '/api/projects';

export const generatePlan       = (id, pts)             => api.post(`${BASE}/${id}/generate-plan`, { points_per_sprint: pts });
export const exportJira         = (id, format = 'csv')  => api.get(`${BASE}/${id}/export/jira`, { params: { format }, responseType: 'blob' });

export const getMyProjects      = ()                    => api.get(BASE);
export const createProject      = (name, desc)          => api.post(BASE, { name, description: desc });
export const updateProject      = (id, data)            => api.put(`${BASE}/${id}`, data);
export const deleteProject      = (id)                  => api.delete(`${BASE}/${id}`);
export const getProjectDetail   = (id)                  => api.get(`${BASE}/${id}`);
export const getWBS             = (id)                  => api.get(`${BASE}/${id}/wbs`);
export const getRoadmap         = (id)                  => api.get(`${BASE}/${id}/roadmap`);
export const getProjectMembers  = (id)                  => api.get(`${BASE}/${id}/members`);
export const addMember          = (id, userId)          => api.post(`${BASE}/${id}/members`, { user_id: userId });
export const updateMemberRole   = (id, memberId, role)  => api.patch(`${BASE}/${id}/members/${memberId}`, { role });
// skills: array of strings or comma-separated string
export const updateMemberSkills = (id, memberId, skills) => api.patch(`${BASE}/${id}/members/${memberId}/skills`, { skills });
// PM generates a 6-character invite code → { code }
export const generateInvite     = (id)                  => api.post(`${BASE}/${id}/invite`);
// Any registered user redeems the code → joins the project
export const joinByCode         = (code)                => api.post(`${BASE}/join`, { code });
export const getActivities      = (id)                  => api.get(`${BASE}/${id}/activities`);
export const getMetrics         = (id)                  => api.get(`${BASE}/${id}/metrics`);
