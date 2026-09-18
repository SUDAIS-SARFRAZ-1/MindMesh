const projectService = require('../services/project.service');
const projectModel = require('../models/project.model');
const { successResponse, errorResponse } = require('../utils/responseHelper');

const getMyProjects = async (req, res) => {
    try {
        const projects = await projectService.getUserProjects(req.user.userId);
        return successResponse(res, 200, 'Projects retrieved', projects);
    } catch (error) {
        return errorResponse(res, 500, error.message);
    }
};

const getProjectDetail = async (req, res) => {
    try {
        const detail = await projectService.getDetail(req.params.id);
        return successResponse(res, 200, 'Project details', detail);
    } catch (error) {
        return errorResponse(res, 404, error.message);
    }
};

const getMembers = async (req, res) => {
    try {
        const members = await projectService.getProjectMembers(req.params.id);
        return successResponse(res, 200, 'Members retrieved', members);
    } catch (error) {
        return errorResponse(res, 500, error.message);
    }
};

const createProject = async (req, res) => {
    try {
        const { name, description, sprint_duration } = req.body;
        if (!name) return errorResponse(res, 400, 'Project name is required');
        const project = await projectService.create(name, description, req.user.userId, sprint_duration);
        return successResponse(res, 201, 'Project created', project);
    } catch (error) {
        return errorResponse(res, 400, error.message);
    }
};

const updateProject = async (req, res) => {
    try {
        if (req.projectRole !== 'PM') return errorResponse(res, 403, 'Only PM can update the project');
        const project = await projectModel.update(req.params.id, req.body);
        return successResponse(res, 200, 'Project updated', project);
    } catch (error) {
        return errorResponse(res, 400, error.message);
    }
};

const deleteProject = async (req, res) => {
    try {
        if (req.projectRole !== 'PM') return errorResponse(res, 403, 'Only PM can delete the project');
        await projectModel.remove(req.params.id);
        return successResponse(res, 200, 'Project deleted');
    } catch (error) {
        return errorResponse(res, 500, error.message);
    }
};

const updateMemberRole = async (req, res) => {
    try {
        if (req.projectRole !== 'PM') return errorResponse(res, 403, 'Only PM can change roles');
        const { role } = req.body;
        if (!role) return errorResponse(res, 400, 'Role is required');
        const member = await projectModel.updateMemberRole(req.params.id, req.params.memberId, role);
        return successResponse(res, 200, 'Role updated', member);
    } catch (error) {
        return errorResponse(res, 400, error.message);
    }
};

// PATCH /api/projects/:id/members/:memberId/skills  Body: { skills }
// PM can edit anyone's skills; a member may edit their own.
const updateMemberSkills = async (req, res) => {
    try {
        const isSelf = String(req.params.memberId) === String(req.user.userId);
        if (req.projectRole !== 'PM' && !isSelf) {
            return errorResponse(res, 403, 'You can only edit your own skills');
        }
        const raw = Array.isArray(req.body.skills) ? req.body.skills.join(',') : (req.body.skills ?? '');
        // Normalize: trim, dedupe, drop empties, cap length
        const skills = [...new Set(
            String(raw).split(',').map((s) => s.trim()).filter(Boolean)
        )].slice(0, 20).join(',');
        const member = await projectModel.updateMemberSkills(req.params.id, req.params.memberId, skills);
        if (!member) return errorResponse(res, 404, 'Member not found');
        return successResponse(res, 200, 'Skills updated', member);
    } catch (error) {
        return errorResponse(res, 400, error.message);
    }
};

// Returns a 6-character invite code
const inviteMember = async (req, res) => {
    try {
        if (req.projectRole !== 'PM') return errorResponse(res, 403, 'Only PM can invite');
        const code = await projectService.createInvite(req.params.id);
        return successResponse(res, 200, 'Invite code generated', { code });
    } catch (error) {
        return errorResponse(res, 400, error.message);
    }
};

// POST /api/projects/:id/members  Body: { user_id } — PM adds a registered user directly
const addMember = async (req, res) => {
    try {
        if (req.projectRole !== 'PM') return errorResponse(res, 403, 'Only PM can add members');
        const { user_id } = req.body;
        if (!user_id) return errorResponse(res, 400, 'user_id is required');
        const project = await projectService.addMemberById(req.params.id, user_id);
        return successResponse(res, 201, 'Member added', project);
    } catch (error) {
        return errorResponse(res, 400, error.message);
    }
};

// Body: { code }  — developer enters the 6-character code
const joinProject = async (req, res) => {
    try {
        const result = await projectService.joinProject(req.body.code, req.user.userId);
        return successResponse(res, 200, 'Successfully joined project', result);
    } catch (error) {
        return errorResponse(res, 400, error.message);
    }
};

const getActivities = async (req, res) => {
    try {
        const activities = await projectModel.getActivities(req.params.id);
        return successResponse(res, 200, 'Activities retrieved', activities);
    } catch (error) {
        return errorResponse(res, 500, error.message);
    }
};

const getMetrics = async (req, res) => {
    try {
        const metrics = await projectModel.getMetrics(req.params.id);
        return successResponse(res, 200, 'Metrics retrieved', metrics);
    } catch (error) {
        return errorResponse(res, 500, error.message);
    }
};

const getWBS = async (req, res) => {
    try {
        const wbs = await projectService.getWBS(req.params.id);
        return successResponse(res, 200, 'WBS retrieved', wbs);
    } catch (error) {
        return errorResponse(res, 500, error.message);
    }
};

const getRoadmap = async (req, res) => {
    try {
        const roadmap = await projectService.getRoadmap(req.params.id);
        return successResponse(res, 200, 'Roadmap retrieved', roadmap);
    } catch (error) {
        return errorResponse(res, 500, error.message);
    }
};

const generatePlan = async (req, res) => {
    try {
        if (req.projectRole !== 'PM') return errorResponse(res, 403, 'Only PM can generate a plan');
        const sprints = await projectService.generatePlan(req.params.id, req.body.points_per_sprint);
        return successResponse(res, 201, 'Plan generated', sprints);
    } catch (error) {
        return errorResponse(res, 400, error.message);
    }
};

// GET /api/projects/:id/export/jira?format=csv|json
const exportJira = async (req, res) => {
    try {
        const wbs = await projectService.getWBS(req.params.id);

        // Flatten the hierarchy into Jira-style issue rows
        const rows = [];
        for (const epic of wbs) {
            rows.push({ issue_type: 'Epic', summary: epic.title, description: epic.description || '', story_points: '', parent: '', status: '' });
            for (const story of epic.stories) {
                rows.push({ issue_type: 'Story', summary: story.title, description: story.acceptance_criteria || '', story_points: story.story_points ?? '', parent: epic.title, status: '' });
                for (const task of story.tasks) {
                    rows.push({ issue_type: 'Task', summary: task.title, description: '', story_points: '', parent: story.title, status: task.status });
                }
            }
        }

        if ((req.query.format || 'json').toLowerCase() === 'csv') {
            const headers = ['Issue Type', 'Summary', 'Description', 'Story Points', 'Parent', 'Status'];
            const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
            const csv = [
                headers.join(','),
                ...rows.map(r => [r.issue_type, r.summary, r.description, r.story_points, r.parent, r.status].map(esc).join(',')),
            ].join('\n');

            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', `attachment; filename="backlog-${req.params.id}.csv"`);
            return res.status(200).send(csv);
        }

        return successResponse(res, 200, 'Jira export', rows);
    } catch (error) {
        return errorResponse(res, 500, error.message);
    }
};

module.exports = {
    createProject, getMyProjects, getProjectDetail, getMembers,
    updateProject, deleteProject, updateMemberRole, updateMemberSkills,
    inviteMember, joinProject, addMember,
    getActivities, getMetrics, getWBS, getRoadmap, generatePlan, exportJira,
};
