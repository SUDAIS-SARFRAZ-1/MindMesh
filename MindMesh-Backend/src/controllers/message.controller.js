const Message = require('../models/message.model');
const { emitToProject } = require('../services/socket.service');
const { successResponse, errorResponse } = require('../utils/responseHelper');

const getMessages = async (req, res) => {
    try {
        const messages = await Message.find({ project_id: req.params.id })
            .sort({ timestamp: 1 })
            .limit(100);
        return successResponse(res, 200, 'Messages retrieved', messages);
    } catch (error) {
        return errorResponse(res, 500, error.message);
    }
};

const sendMessage = async (req, res) => {
    try {
        const { content } = req.body;
        if (!content) return errorResponse(res, 400, 'Content is required');

        const msg = await Message.create({
            project_id:  req.params.id,
            sender_id:   String(req.user.userId),
            sender_name: req.user.name,
            content,
        });

        // Broadcast to all project members connected via socket
        emitToProject(req.params.id, 'new_message', msg);

        return successResponse(res, 201, 'Message sent', msg);
    } catch (error) {
        return errorResponse(res, 500, error.message);
    }
};

module.exports = { getMessages, sendMessage };
