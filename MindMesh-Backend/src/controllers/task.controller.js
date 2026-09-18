const taskModel = require('../models/task.model');
const taskService = require('../services/task.service');
const analytics = require('../services/analytics.service');
const Comment = require('../models/comment.model');
const { sendNotification } = require('../services/notification.service');
const projectModel = require('../models/project.model');
const { isValidStatus, canTransition, transitionError } = require('../utils/taskState');
const { pool } = require('../config/pg');
const { successResponse, errorResponse } = require('../utils/responseHelper');

const getTasks = async (req, res) => {
    try {
        const tasks = await taskModel.getTasks(req.params.id, req.query);
        return successResponse(res, 200, 'Tasks retrieved', tasks);
    } catch (error) {
        return errorResponse(res, 500, error.message);
    }
};

const getMyTasks = async (req, res) => {
    try {
        const tasks = await taskModel.getMyTasks(req.params.id, req.user.userId);
        return successResponse(res, 200, 'My tasks retrieved', tasks);
    } catch (error) {
        return errorResponse(res, 500, error.message);
    }
};

const createTask = async (req, res) => {
    try {
        const { title, sprint_id, story_id, estimated_hours, assigned_to } = req.body;
        if (!title) return errorResponse(res, 400, 'Title is required');
        const task = await taskModel.createTask({ title, sprint_id, story_id, estimated_hours, assigned_to });
        return successResponse(res, 201, 'Task created', task);
    } catch (error) {
        return errorResponse(res, 400, error.message);
    }
};

const getTask = async (req, res) => {
    try {
        const task = await taskModel.getTaskById(req.params.taskId);
        if (!task) return errorResponse(res, 404, 'Task not found');
        return successResponse(res, 200, 'Task retrieved', task);
    } catch (error) {
        return errorResponse(res, 500, error.message);
    }
};

const patchTask = async (req, res) => {
    try {
        // If status is being changed via PATCH, enforce the same state machine
        if (req.body.status !== undefined) {
            if (!isValidStatus(req.body.status)) {
                return errorResponse(res, 400, 'Invalid status value');
            }
            const current = await taskModel.getTaskById(req.params.taskId);
            if (!current) return errorResponse(res, 404, 'Task not found');
            if (!canTransition(current.status, req.body.status)) {
                return errorResponse(res, 400, transitionError(current.status, req.body.status));
            }
        }
        const task = await taskModel.updateTask(req.params.taskId, req.body);
        if (!task) return errorResponse(res, 404, 'Task not found');
        await analytics.recalculate(req.projectId);
        return successResponse(res, 200, 'Task updated', task);
    } catch (error) {
        return errorResponse(res, 400, error.message);
    }
};

const deleteTask = async (req, res) => {
    try {
        if (req.projectRole !== 'PM') return errorResponse(res, 403, 'Only PM can delete tasks');
        await taskModel.deleteTask(req.params.taskId);
        return successResponse(res, 200, 'Task deleted');
    } catch (error) {
        return errorResponse(res, 500, error.message);
    }
};

const updateStatus = async (req, res) => {
    try {
        const { status } = req.body;
        if (!status) return errorResponse(res, 400, 'Status is required');
        if (!isValidStatus(status)) {
            return errorResponse(res, 400, 'Status must be one of: backlog, in_progress, review, done');
        }

        // State Pattern: validate the transition against the task's current status
        const current = await taskModel.getTaskById(req.params.taskId);
        if (!current) return errorResponse(res, 404, 'Task not found');
        if (!canTransition(current.status, status)) {
            return errorResponse(res, 400, transitionError(current.status, status));
        }

        const task = await taskService.updateTask(req.params.taskId, req.projectId, { status });
        const pmUserId = await projectModel.findProjectPM(req.projectId);
        if (pmUserId && String(pmUserId) !== String(req.user.userId)) {
            await sendNotification(pmUserId, 'task_updated',
                `${req.user.name} moved "${task.title}" to ${status}`, req.projectId);
        }
        return successResponse(res, 200, 'Status updated', task);
    } catch (error) {
        return errorResponse(res, 400, error.message);
    }
};

const assignTask = async (req, res) => {
    try {
        const { assigned_to } = req.body;
        if (!assigned_to) return errorResponse(res, 400, 'assigned_to is required');

        // Assignee must be a member of this project
        const member = await pool.query(
            `SELECT 1 FROM project_members WHERE project_id = $1 AND user_id = $2`,
            [req.projectId, assigned_to]
        );
        if (!member.rows.length) {
            return errorResponse(res, 400, 'Cannot assign — user is not a member of this project');
        }

        const task = await taskService.assignTask(req.params.taskId, req.projectId, assigned_to);
        if (String(assigned_to) !== String(req.user.userId)) {
            await sendNotification(assigned_to, 'task_assigned',
                `You have been assigned "${task.title}"`, req.projectId);
        }
        return successResponse(res, 200, 'Task assigned', task);
    } catch (error) {
        return errorResponse(res, 400, error.message);
    }
};

const getAnalytics = async (req, res) => {
    try {
        const metrics = await analytics.recalculate(req.params.id);
        return successResponse(res, 200, 'Analytics retrieved', metrics);
    } catch (error) {
        return errorResponse(res, 500, error.message);
    }
};

const addComment = async (req, res) => {
    try {
        const { content } = req.body;
        if (!content) return errorResponse(res, 400, 'Content is required');
        const comment = await Comment.create({
            task_id:     req.params.taskId,
            user_id:     String(req.user.userId),
            author_name: req.user.name,
            content,
        });
        return successResponse(res, 201, 'Comment added', comment);
    } catch (error) {
        return errorResponse(res, 500, error.message);
    }
};

const getComments = async (req, res) => {
    try {
        const comments = await Comment.find({ task_id: req.params.taskId }).sort({ created_at: 1 });
        return successResponse(res, 200, 'Comments retrieved', comments);
    } catch (error) {
        return errorResponse(res, 500, error.message);
    }
};

module.exports = {
    getTasks, getMyTasks, createTask,
    getTask, patchTask, deleteTask,
    updateStatus, assignTask, getAnalytics,
    addComment, getComments,
};
