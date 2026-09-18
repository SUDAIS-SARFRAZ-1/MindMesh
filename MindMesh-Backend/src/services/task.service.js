const taskModel = require('../models/task.model');
const analytics = require('./analytics.service');

const updateTask = async (taskId, projectId, fields) => {
    const updatedTask = await taskModel.updateTask(taskId, fields);
    await analytics.recalculate(projectId);
    return updatedTask;
};

const assignTask = async (taskId, projectId, assignedToUserId) => {
    const updatedTask = await taskModel.updateTask(taskId, { assigned_to: assignedToUserId });
    await analytics.recalculate(projectId);
    return updatedTask;
};

module.exports = { updateTask, assignTask };
