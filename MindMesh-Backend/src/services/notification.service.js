const Notification = require('../models/notification.model');
const { emitToUser } = require('./socket.service');

const sendNotification = async (userId, type, message, projectId = null) => {
    const notification = await Notification.create({
        user_id: String(userId),
        project_id: projectId ? String(projectId) : undefined,
        type,
        message,
    });
    emitToUser(userId, 'notification', notification);
    return notification;
};

module.exports = { sendNotification };
