const { pool } = require('../config/pg');

const getTasks = async (projectId, filters = {}) => {
    let query = `
        SELECT t.*, u.full_name AS assignee_name
        FROM tasks t
        JOIN sprints s ON t.sprint_id = s.sprint_id
        LEFT JOIN users u ON t.assigned_to = u.user_id
        WHERE s.project_id = $1
    `;
    const params = [projectId];

    if (filters.sprint) { params.push(filters.sprint); query += ` AND t.sprint_id = $${params.length}`; }
    if (filters.status) { params.push(filters.status); query += ` AND t.status = $${params.length}`; }
    if (filters.assignee) { params.push(filters.assignee); query += ` AND t.assigned_to = $${params.length}`; }

    query += ` ORDER BY t.updated_at DESC`;
    const res = await pool.query(query, params);
    return res.rows;
};

const getMyTasks = async (projectId, userId) => {
    const res = await pool.query(
        `SELECT t.*, u.full_name AS assignee_name
         FROM tasks t
         JOIN sprints s ON t.sprint_id = s.sprint_id
         LEFT JOIN users u ON t.assigned_to = u.user_id
         WHERE s.project_id = $1 AND t.assigned_to = $2
         ORDER BY t.updated_at DESC`,
        [projectId, userId]
    );
    return res.rows;
};

const getTaskById = async (taskId) => {
    const res = await pool.query(
        `SELECT t.*,
                u.full_name AS assignee_name,
                s.title               AS story_title,
                s.acceptance_criteria AS story_acceptance_criteria,
                s.story_points        AS story_points,
                e.title               AS epic_title
         FROM tasks t
         LEFT JOIN users   u ON t.assigned_to = u.user_id
         LEFT JOIN stories s ON t.story_id    = s.story_id
         LEFT JOIN epics   e ON s.epic_id     = e.epic_id
         WHERE t.task_id = $1`,
        [taskId]
    );
    return res.rows[0] ?? null;
};

const createTask = async ({ sprint_id, story_id, title, estimated_hours = 0, assigned_to = null }) => {
    const res = await pool.query(
        `INSERT INTO tasks (sprint_id, story_id, title, estimated_hours, assigned_to, status)
         VALUES ($1, $2, $3, $4, $5, 'backlog')
         RETURNING *`,
        [sprint_id || null, story_id || null, title, estimated_hours, assigned_to]
    );
    return res.rows[0];
};

const updateTask = async (taskId, fields) => {
    const allowed = ['title', 'status', 'assigned_to', 'estimated_hours', 'actual_hours', 'sprint_id', 'story_id'];
    const filtered = Object.fromEntries(Object.entries(fields).filter(([k]) => allowed.includes(k)));
    if (!Object.keys(filtered).length) throw new Error('No valid fields to update');

    const keys = Object.keys(filtered).map((k, i) => `${k} = $${i + 2}`).join(', ');
    const values = Object.values(filtered);

    const res = await pool.query(
        `UPDATE tasks SET ${keys}, updated_at = NOW() WHERE task_id = $1 RETURNING *`,
        [taskId, ...values]
    );
    return res.rows[0];
};

const deleteTask = async (taskId) => {
    await pool.query(`DELETE FROM tasks WHERE task_id = $1`, [taskId]);
};

const getSprintTasks = async (sprintId) => {
    const res = await pool.query(
        `SELECT t.*, u.full_name AS assignee_name
         FROM tasks t
         LEFT JOIN users u ON t.assigned_to = u.user_id
         WHERE t.sprint_id = $1
         ORDER BY t.updated_at DESC`,
        [sprintId]
    );
    return res.rows;
};

module.exports = { getTasks, getMyTasks, getTaskById, createTask, updateTask, deleteTask, getSprintTasks };
