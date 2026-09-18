const { pool } = require('../config/pg');

const calcVelocity = async (projectId) => {
    const res = await pool.query(
        `SELECT s.sprint_id, COUNT(t.task_id) FILTER (WHERE t.status = 'done') AS completed
         FROM sprints s
         LEFT JOIN tasks t ON s.sprint_id = t.sprint_id
         WHERE s.project_id = $1
         GROUP BY s.sprint_id, s.start_date
         ORDER BY s.start_date DESC
         LIMIT 3`,
        [projectId]
    );

    const counts = res.rows.map(r => parseInt(r.completed) || 0);
    return (counts[0] || 0) * 0.5 + (counts[1] || 0) * 0.3 + (counts[2] || 0) * 0.2;
};

const calcBurndown = async (projectId) => {
    const sprintRes = await pool.query(
        `SELECT sprint_id, start_date, end_date
         FROM sprints
         WHERE project_id = $1 AND status = 'active'
         ORDER BY start_date DESC
         LIMIT 1`,
        [projectId]
    );

    if (!sprintRes.rows.length) return [];

    const { sprint_id, start_date, end_date } = sprintRes.rows[0];

    const tasksRes = await pool.query(
        `SELECT status, updated_at FROM tasks WHERE sprint_id = $1`,
        [sprint_id]
    );

    const tasks = tasksRes.rows;
    if (!tasks.length) return [];

    const total = tasks.length;
    const doneTasks = tasks.filter(t => t.status === 'done');

    const start = new Date(start_date);
    const today = new Date();
    const end = end_date ? new Date(end_date) : today;
    const effectiveEnd = today < end ? today : end;

    const result = [];
    const cursor = new Date(start);
    cursor.setHours(23, 59, 59, 999);

    while (cursor <= effectiveEnd) {
        const doneByDay = doneTasks.filter(t => new Date(t.updated_at) <= cursor).length;
        result.push({
            day: cursor.toISOString().split('T')[0],
            remaining: total - doneByDay,
        });
        cursor.setDate(cursor.getDate() + 1);
    }

    return result;
};

const calcWorkload = async (projectId) => {
    const res = await pool.query(
        `SELECT u.user_id, u.full_name AS name, COUNT(t.task_id) AS count
         FROM tasks t
         JOIN sprints s ON t.sprint_id = s.sprint_id
         JOIN users u ON t.assigned_to = u.user_id
         WHERE s.project_id = $1 AND t.status = 'in_progress'
         GROUP BY u.user_id, u.full_name`,
        [projectId]
    );

    return res.rows.map(r => ({ user_id: r.user_id, name: r.name, count: parseInt(r.count) }));
};

const calcSprintHealth = async (projectId) => {
    const res = await pool.query(
        `SELECT s.sprint_id, s.start_date, s.end_date,
                COUNT(t.task_id) AS total,
                COUNT(t.task_id) FILTER (WHERE t.status = 'done') AS done
         FROM sprints s
         LEFT JOIN tasks t ON s.sprint_id = t.sprint_id
         WHERE s.project_id = $1 AND s.status = 'active'
         GROUP BY s.sprint_id, s.start_date, s.end_date
         LIMIT 1`,
        [projectId]
    );

    if (!res.rows.length) return { score: 100, at_risk: false };

    const { sprint_id, start_date, end_date, total, done } = res.rows[0];
    const score = parseInt(total) > 0
        ? Math.round((parseInt(done) / parseInt(total)) * 100)
        : 100;

    let at_risk = false;
    if (score < 40 && start_date && end_date) {
        const midpoint = new Date(
            (new Date(start_date).getTime() + new Date(end_date).getTime()) / 2
        );
        at_risk = new Date() > midpoint;
    }

    if (at_risk) {
        await pool.query(
            `UPDATE sprints SET status = 'at-risk' WHERE sprint_id = $1 AND status = 'active'`,
            [sprint_id]
        );
    }

    return { score, at_risk };
};

const recalculate = async (projectId) => {
    const [velocity, burndown, workload, sprint_health] = await Promise.all([
        calcVelocity(projectId),
        calcBurndown(projectId),
        calcWorkload(projectId),
        calcSprintHealth(projectId),
    ]);

    return { velocity, burndown, workload, sprint_health };
};

module.exports = { recalculate };
