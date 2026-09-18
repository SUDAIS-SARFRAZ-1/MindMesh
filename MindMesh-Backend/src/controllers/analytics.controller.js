const analytics = require('../services/analytics.service');
const projectModel = require('../models/project.model');
const { successResponse, errorResponse } = require('../utils/responseHelper');

// GET /api/analytics/:projectId/dashboard
// Combines velocity + burndown + workload + sprint_health into one payload for the dashboard
const getDashboard = async (req, res) => {
    try {
        const [analyticsData, metrics] = await Promise.all([
            analytics.recalculate(req.params.projectId),
            projectModel.getMetrics(req.params.projectId),
        ]);

        return successResponse(res, 200, 'Analytics dashboard', {
            ...analyticsData,
            metrics,
        });
    } catch (error) {
        return errorResponse(res, 500, error.message);
    }
};

module.exports = { getDashboard };
