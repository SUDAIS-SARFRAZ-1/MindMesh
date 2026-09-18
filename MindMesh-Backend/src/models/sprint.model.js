const { pool } = require('../config/pg');

const getSprintsWithTaskCounts = async (projectId) => {
    const res = await pool.query(
        `SELECT s.*,
            COUNT(t.task_id) FILTER (WHERE t.status = 'backlog')     AS backlog_count,
            COUNT(t.task_id) FILTER (WHERE t.status = 'in_progress') AS in_progress_count,
            COUNT(t.task_id) FILTER (WHERE t.status = 'review')      AS review_count,
            COUNT(t.task_id) FILTER (WHERE t.status = 'done')        AS done_count
         FROM sprints s
         LEFT JOIN tasks t ON s.sprint_id = t.sprint_id
         WHERE s.project_id = $1
         GROUP BY s.sprint_id
         ORDER BY s.start_date ASC`,
        [projectId]
    );
    return res.rows;
};

const getSprintById = async (sprintId) => {
    const res = await pool.query(`SELECT * FROM sprints WHERE sprint_id = $1`, [sprintId]);
    return res.rows[0] ?? null;
};

const createSprint = async (projectId, { name, start_date, end_date }) => {
    // Default start_date to today so NOT NULL columns don't reject the insert
    const today = new Date().toISOString().split('T')[0];
    const res = await pool.query(
        `INSERT INTO sprints (project_id, name, start_date, end_date, status)
         VALUES ($1, $2, $3, $4, 'planning')
         RETURNING *`,
        [projectId, name, start_date || today, end_date || null]
    );
    return res.rows[0];
};

const updateSprint = async (sprintId, fields) => {
    const allowed = ['name', 'start_date', 'end_date', 'status'];
    const filtered = Object.fromEntries(Object.entries(fields).filter(([k]) => allowed.includes(k)));
    if (!Object.keys(filtered).length) throw new Error('No valid fields to update');

    const keys = Object.keys(filtered).map((k, i) => `${k} = $${i + 2}`).join(', ');
    const values = Object.values(filtered);

    const res = await pool.query(
        `UPDATE sprints SET ${keys} WHERE sprint_id = $1 RETURNING *`,
        [sprintId, ...values]
    );
    return res.rows[0];
};

const deleteSprint = async (sprintId) => {
    await pool.query(`DELETE FROM sprints WHERE sprint_id = $1`, [sprintId]);
};

module.exports = { getSprintsWithTaskCounts, getSprintById, createSprint, updateSprint, deleteSprint };
