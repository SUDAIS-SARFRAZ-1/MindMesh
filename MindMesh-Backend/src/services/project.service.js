const projectModel = require('../models/project.model');

const create = async (name, description, ownerId, sprintDuration) => {
    return await projectModel.create(name, description, ownerId, sprintDuration);
};

const getUserProjects = async (userId) => {
    return await projectModel.findByUser(userId);
};

const getDetail = async (projectId) => {
    const project = await projectModel.findByIdWithMembers(projectId);
    if (!project) throw new Error('Project not found');
    return project;
};

const getProjectMembers = async (projectId) => {
    return await projectModel.findMembers(projectId);
};

// Returns a 6-character invite code (per workflow Journey C)
const createInvite = async (projectId) => {
    const record = await projectModel.createInviteCode(projectId);
    return record.code;
};

// PM adds a registered user directly (invite-by-email flow)
const addMemberById = async (projectId, userId) => {
    const already = await projectModel.isMember(projectId, userId);
    if (already) throw new Error('User is already a member of this project');
    await projectModel.addMember(projectId, userId, 'developer');
    return await projectModel.findByIdWithMembers(projectId);
};

const joinProject = async (code, userId) => {
    if (!code) throw new Error('Invite code is required');
    const record = await projectModel.findValidInviteByCode(code);
    if (!record) throw new Error('Invalid or expired invite code');

    const already = await projectModel.isMember(record.project_id, userId);
    if (already) throw new Error('You are already a member of this project');

    await projectModel.joinByCode(code, record.project_id, userId);
    return await projectModel.findByIdWithMembers(record.project_id);
};

const getWBS = async (projectId) => projectModel.getWBS(projectId);

const getRoadmap = async (projectId) => projectModel.getRoadmap(projectId);

const generatePlan = async (projectId, pointsPerSprint) => {
    const project = await projectModel.findByIdWithMembers(projectId);
    if (!project) throw new Error('Project not found');
    const duration = project.sprint_duration || 14;
    return await projectModel.generatePlan(projectId, duration, pointsPerSprint);
};

module.exports = {
    create, getUserProjects, getDetail, getProjectMembers,
    createInvite, joinProject, addMemberById, getWBS, getRoadmap, generatePlan,
};
