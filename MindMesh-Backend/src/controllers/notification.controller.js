const Notification = require('../models/notification.model');
const { successResponse, errorResponse } = require('../utils/responseHelper');

const getNotifications = async (req, res) => {
    try {
        const notifications = await Notification.find({
            user_id: String(req.user.userId),
            read: false,
        }).sort({ created_at: -1 });
        return successResponse(res, 200, 'Notifications retrieved', notifications);
    } catch (error) {
        return errorResponse(res, 500, error.message);
    }
};

const markAsRead = async (req, res) => {
    try {
        const notification = await Notification.findOneAndUpdate(
            { _id: req.params.id, user_id: String(req.user.userId) },
            { read: true },
            { returnDocument: 'after' }
        );
        if (!notification) return errorResponse(res, 404, 'Notification not found');
        return successResponse(res, 200, 'Notification marked as read', notification);
    } catch (error) {
        return errorResponse(res, 500, error.message);
    }
};

module.exports = { getNotifications, markAsRead };
