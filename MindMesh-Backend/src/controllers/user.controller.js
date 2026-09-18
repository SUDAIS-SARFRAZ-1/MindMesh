const userModel = require('../models/user.model');
const { successResponse, errorResponse } = require('../utils/responseHelper');

// GET /api/users/search?q=<email or name>
// Returns registered MindMesh users matching the query (for member invites)
const searchUsers = async (req, res) => {
    try {
        const q = (req.query.q || '').trim();
        if (q.length < 2) return successResponse(res, 200, 'Query too short', []);
        const users = await userModel.searchByEmail(q);
        return successResponse(res, 200, 'Users found', users);
    } catch (error) {
        return errorResponse(res, 500, error.message);
    }
};

module.exports = { searchUsers };
