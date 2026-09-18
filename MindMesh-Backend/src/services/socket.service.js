let io;
const userSockets = new Map(); // userId -> Set<socketId>

const setIo = (ioInstance) => {
    io = ioInstance;
};

const addUserSocket = (userId, socketId) => {
    const key = String(userId);
    if (!userSockets.has(key)) userSockets.set(key, new Set());
    userSockets.get(key).add(socketId);
};

const removeUserSocket = (userId, socketId) => {
    const key = String(userId);
    userSockets.get(key)?.delete(socketId);
    if (userSockets.get(key)?.size === 0) userSockets.delete(key);
};

const emitToProject = (projectId, event, data) => {
    if (!io) return;
    io.to(`project_${projectId}`).emit(event, data);
};

const emitToUser = (userId, event, data) => {
    if (!io) return;
    const socketIds = userSockets.get(String(userId));
    if (!socketIds) return;
    socketIds.forEach((socketId) => io.to(socketId).emit(event, data));
};

module.exports = { setIo, addUserSocket, removeUserSocket, emitToUser, emitToProject };
