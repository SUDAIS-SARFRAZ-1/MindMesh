const sprintModel = require('../models/sprint.model');

const getProjectSprints = async (projectId) => {
    return await sprintModel.getSprintsWithTaskCounts(projectId);
};

module.exports = { getProjectSprints };