const axios = require('axios');
const mongoose = require('mongoose');
const { pool } = require('../config/pg');
const { successResponse } = require('../utils/responseHelper');

const MEETING_AGENT_URL  = process.env.MEETING_AGENT_URL  || 'http://localhost:8001';
const PLANNING_AGENT_URL = process.env.PLANNING_AGENT_URL || 'http://localhost:8002';

const checkPostgres = async () => {
    try {
        await pool.query('SELECT 1');
        return { status: 'up' };
    } catch (e) {
        return { status: 'down', error: e.message };
    }
};

const checkMongo = () => {
    // 1 = connected (mongoose readyState)
    const connected = mongoose.connection.readyState === 1;
    return { status: connected ? 'up' : 'down' };
};

const checkAgent = async (url) => {
    try {
        const { data } = await axios.get(`${url}/health`, { timeout: 3000 });
        return { status: 'up', detail: data };
    } catch (e) {
        return { status: 'down', error: e.code || e.message };
    }
};

// GET /api/system/health
const getHealth = async (req, res) => {
    const [postgres, meetingAgent, planningAgent] = await Promise.all([
        checkPostgres(),
        checkAgent(MEETING_AGENT_URL),
        checkAgent(PLANNING_AGENT_URL),
    ]);
    const mongo = checkMongo();

    const services = { postgres, mongodb: mongo, meeting_agent: meetingAgent, planning_agent: planningAgent };
    const allUp = Object.values(services).every(s => s.status === 'up');

    return successResponse(res, 200, allUp ? 'All systems operational' : 'Degraded — one or more services down', {
        overall: allUp ? 'healthy' : 'degraded',
        services,
        timestamp: new Date().toISOString(),
    });
};

module.exports = { getHealth };
