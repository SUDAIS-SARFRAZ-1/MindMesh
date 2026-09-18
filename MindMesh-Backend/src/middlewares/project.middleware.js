const { pool } = require('../config/pg');
const { errorResponse } = require('../utils/responseHelper');

// Used on /api/projects/:id/* routes — project ID is in req.params.id
const requireProjectMember = async (req, res, next) => {
    try {
        const projectId = req.params.id;
        const userId = req.user.userId;

        const result = await pool.query(
            `SELECT role FROM project_members WHERE project_id = $1 AND user_id = $2`,
            [projectId, userId]
        );

        if (result.rows.length === 0) {
            return errorResponse(res, 403, 'Forbidden: You are not a member of this project.');
        }

        req.projectRole = result.rows[0].role;
        req.projectId = projectId;
        next();
    } catch {
        return errorResponse(res, 500, 'Server error checking project membership.');
    }
};

// Used on /api/tasks/:taskId/* routes — resolves project from task → sprint
const requireTaskMember = async (req, res, next) => {
    try {
        const { taskId } = req.params;
        const userId = req.user.userId;

        const taskResult = await pool.query(
            `SELECT s.project_id
             FROM tasks t
             JOIN sprints s ON t.sprint_id = s.sprint_id
             WHERE t.task_id = $1`,
            [taskId]
        );

        if (taskResult.rows.length === 0) {
            return errorResponse(res, 404, 'Task not found.');
        }

        const projectId = taskResult.rows[0].project_id;

        const memberResult = await pool.query(
            `SELECT role FROM project_members WHERE project_id = $1 AND user_id = $2`,
            [projectId, userId]
        );

        if (memberResult.rows.length === 0) {
            return errorResponse(res, 403, 'Forbidden: You are not a member of this project.');
        }

        req.projectRole = memberResult.rows[0].role;
        req.projectId = projectId;
        next();
    } catch {
        return errorResponse(res, 500, 'Server error checking task membership.');
    }
};

// Used on /api/sprints/:id/* routes — resolves project from sprint
const requireSprintMember = async (req, res, next) => {
    try {
        const sprintResult = await pool.query(
            `SELECT project_id FROM sprints WHERE sprint_id = $1`,
            [req.params.id]
        );
        if (!sprintResult.rows.length) return errorResponse(res, 404, 'Sprint not found.');

        const projectId = sprintResult.rows[0].project_id;
        const memberResult = await pool.query(
            `SELECT role FROM project_members WHERE project_id = $1 AND user_id = $2`,
            [projectId, req.user.userId]
        );
        if (!memberResult.rows.length) {
            return errorResponse(res, 403, 'Forbidden: You are not a member of this project.');
        }
        req.projectRole = memberResult.rows[0].role;
        req.projectId = projectId;
        next();
    } catch {
        return errorResponse(res, 500, 'Server error checking sprint membership.');
    }
};

const requireRole = (requiredRole) => {
    return (req, res, next) => {
        if (req.projectRole !== requiredRole) {
            return errorResponse(res, 403, `Access Denied: Requires ${requiredRole} role.`);
        }
        next();
    };
};

module.exports = { requireProjectMember, requireTaskMember, requireSprintMember, requireRole };
