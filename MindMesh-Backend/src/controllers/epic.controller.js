const epicModel = require('../models/epic.model');
const { successResponse, errorResponse } = require('../utils/responseHelper');

const getEpics = async (req, res) => {
    try {
        const epics = await epicModel.getByProject(req.params.id);
        return successResponse(res, 200, 'Epics retrieved', epics);
    } catch (error) {
        return errorResponse(res, 500, error.message);
    }
};

const createEpic = async (req, res) => {
    try {
        if (req.projectRole !== 'PM') return errorResponse(res, 403, 'Only PM can create epics');
        const { title, description } = req.body;
        if (!title) return errorResponse(res, 400, 'Title is required');
        const epic = await epicModel.create(req.params.id, { title, description });
        return successResponse(res, 201, 'Epic created', epic);
    } catch (error) {
        return errorResponse(res, 400, error.message);
    }
};

const updateEpic = async (req, res) => {
    try {
        if (req.projectRole !== 'PM') return errorResponse(res, 403, 'Only PM can update epics');
        const epic = await epicModel.update(req.params.epicId, req.body);
        return successResponse(res, 200, 'Epic updated', epic);
    } catch (error) {
        return errorResponse(res, 400, error.message);
    }
};

module.exports = { getEpics, createEpic, updateEpic };
