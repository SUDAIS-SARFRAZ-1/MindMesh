require('dotenv').config();
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const { createServer } = require('http');
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');

const { connectPG } = require('./config/pg');
const { connectMongo } = require('./config/mongo');

const authRoutes         = require('./routes/auth.routes');
const userRoutes         = require('./routes/user.routes');
const projectRoutes      = require('./routes/project.routes');
const taskRoutes         = require('./routes/task.routes');
const taskItemRoutes     = require('./routes/task-item.routes');
const sprintRoutes       = require('./routes/sprint.routes');
const analyticsRoutes    = require('./routes/analytics.routes');
const meetingRoutes      = require('./routes/meeting.routes');
const notificationRoutes = require('./routes/notification.routes');
const messageRoutes      = require('./routes/message.routes');
const systemRoutes       = require('./routes/system.routes');

const passport      = require('./config/passport');
const Message       = require('./models/message.model');
const socketService = require('./services/socket.service');

const app        = express();
const httpServer = createServer(app);
const PORT       = process.env.PORT || 5000;

// ── Socket.io ─────────────────────────────────────────────────────────────────

const io = new Server(httpServer, {
    cors: { origin: process.env.FRONTEND_URL || 'http://localhost:5173', credentials: true },
});

socketService.setIo(io);

io.use((socket, next) => {
    const token = socket.handshake.auth.token;
    try { socket.user = jwt.verify(token, process.env.JWT_SECRET); next(); }
    catch { next(new Error('Unauthorized')); }
});

io.on('connection', (socket) => {
    socketService.addUserSocket(socket.user.userId, socket.id);

    socket.on('join_project',  (projectId) => socket.join(`project_${projectId}`));
    socket.on('leave_project', (projectId) => socket.leave(`project_${projectId}`));

    socket.on('send_message', async (data) => {
        try {
            const msg = await Message.create({
                project_id:  data.projectId,
                sender_id:   socket.user.userId,
                sender_name: socket.user.name,
                content:     data.content,
            });
            io.to(`project_${data.projectId}`).emit('new_message', msg);
        } catch {
            socket.emit('error', { message: 'Failed to send message' });
        }
    });

    socket.on('disconnect', () => socketService.removeUserSocket(socket.user.userId, socket.id));
});

// ── Express middlewares ───────────────────────────────────────────────────────

app.use(cors({
    origin:  process.env.FRONTEND_URL || 'http://localhost:5173',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(passport.initialize());

// ── Routes ────────────────────────────────────────────────────────────────────

app.use('/api/auth',          authRoutes);
app.use('/api/users',         userRoutes);
app.use('/api/projects',      projectRoutes);
app.use('/api/projects',      taskRoutes);
app.use('/api/tasks',         taskItemRoutes);
app.use('/api/sprints',       sprintRoutes);
app.use('/api/analytics',     analyticsRoutes);
app.use('/api/meetings',      meetingRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/messages',      messageRoutes);
app.use('/api/system',        systemRoutes);

// ── Global error handler ──────────────────────────────────────────────────────

app.use((err, req, res, next) => {
    console.error(`[Error]: ${err.message}`);
    const statusCode = err.statusCode || 500;
    res.status(statusCode).json({
        success: false,
        message: err.message || 'Internal Server Error',
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
    });
});

// ── Startup ───────────────────────────────────────────────────────────────────

const startServer = async () => {
    try {
        console.log('Initializing MindMesh Backend...');
        await connectPG();
        await connectMongo();
        httpServer.listen(PORT, () => {
            console.log(`Server running on http://localhost:${PORT}`);
            console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
        });
    } catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
};

startServer();
