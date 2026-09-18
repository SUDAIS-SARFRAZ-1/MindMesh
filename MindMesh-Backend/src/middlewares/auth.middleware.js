const jwt = require('jsonwebtoken');
const { errorResponse } = require('../utils/responseHelper');

const verifyToken = (req, res, next) => {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.split(' ')[1]
        : null;

    if (!token) {
        return errorResponse(res, 401, 'Access Denied. No token provided.');
    }

    try {
        req.user = jwt.verify(token, process.env.JWT_SECRET);
        next();
    } catch {
        return errorResponse(res, 403, 'Invalid or expired access token.');
    }
};

module.exports = { verifyToken };
