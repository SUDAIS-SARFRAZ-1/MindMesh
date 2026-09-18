const sprintService = require('../services/sprint.service');
const sprintModel = require('../models/sprint.model');
const taskModel = require('../models/task.model');
const { successResponse, errorResponse } = require('../utils/responseHelper');

const getSprints = async (req, res) => {
    try {
        const sprints = await sprintService.getProjectSprints(req.params.id);
        return successResponse(res, 200, 'Sprints retrieved', sprints);
    } catch (error) {
        return errorResponse(res, 500, error.message);
    }
};

const createSprint = async (req, res) => {
    try {
        if (req.projectRole !== 'PM') return errorResponse(res, 403, 'Only PM can create sprints');
        const { name, start_date, end_date } = req.body;
        if (!name) return errorResponse(res, 400, 'Sprint name is required');
        const sprint = await sprintModel.createSprint(req.params.id, { name, start_date, end_date });
        return successResponse(res, 201, 'Sprint created', sprint);
    } catch (error) {
        return errorResponse(res, 400, error.message);
    }
};

const getSprintTasks = async (req, res) => {
    try {
        const tasks = await taskModel.getSprintTasks(req.params.id);
        return successResponse(res, 200, 'Sprint tasks retrieved', tasks);
    } catch (error) {
        return errorResponse(res, 500, error.message);
    }
};

const updateSprint = async (req, res) => {
    try {
        if (req.projectRole !== 'PM') return errorResponse(res, 403, 'Only PM can update sprints');
        const sprint = await sprintModel.updateSprint(req.params.id, req.body);
        return successResponse(res, 200, 'Sprint updated', sprint);
    } catch (error) {
        return errorResponse(res, 400, error.message);
    }
};

const deleteSprint = async (req, res) => {
    try {
        if (req.projectRole !== 'PM') return errorResponse(res, 403, 'Only PM can delete sprints');
        await sprintModel.deleteSprint(req.params.id);
        return successResponse(res, 200, 'Sprint deleted');
    } catch (error) {
        return errorResponse(res, 500, error.message);
    }
};

module.exports = { getSprints, createSprint, getSprintTasks, updateSprint, deleteSprint };
