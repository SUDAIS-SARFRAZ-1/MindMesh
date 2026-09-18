const { randomUUID } = require('crypto');
const { pool } = require('../config/pg');

const create = async (name, description, ownerId, sprintDuration = 14) => {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const projectRes = await client.query(
            `INSERT INTO projects (name, description, owner_id, sprint_duration) VALUES ($1, $2, $3, $4) RETURNING *`,
            [name, description, ownerId, sprintDuration]
        );
        const project = projectRes.rows[0];
        await client.query(
            `INSERT INTO project_members (project_id, user_id, role) VALUES ($1, $2, 'PM')`,
            [project.project_id, ownerId]
        );
        await client.query('COMMIT');
        return project;
    } catch (e) {
        await client.query('ROLLBACK');
        throw e;
    } finally {
        client.release();
    }
};

const findByUser = async (userId) => {
    const res = await pool.query(
        `SELECT p.*,
            pm.role AS my_role,
            (SELECT COUNT(*) FROM project_members m WHERE m.project_id = p.project_id) AS member_count
         FROM projects p
         JOIN project_members pm ON p.project_id = pm.project_id
         WHERE pm.user_id = $1
         ORDER BY p.created_at DESC`,
        [userId]
    );
    return res.rows;
};

const findByIdWithMembers = async (projectId) => {
    const res = await pool.query(
        `SELECT p.*,
            COALESCE(
                json_agg(json_build_object('user_id', u.user_id, 'name', u.full_name, 'role', pm.role))
                FILTER (WHERE u.user_id IS NOT NULL),
                '[]'::json
            ) AS members
         FROM projects p
         LEFT JOIN project_members pm ON p.project_id = pm.project_id
         LEFT JOIN users u ON pm.user_id = u.user_id
         WHERE p.project_id = $1
         GROUP BY p.project_id`,
        [projectId]
    );
    return res.rows[0];
};

const findMembers = async (projectId) => {
    const res = await pool.query(
        `SELECT u.user_id, u.full_name, u.email, pm.role, COALESCE(pm.skills, '') AS skills
         FROM project_members pm
         JOIN users u ON pm.user_id = u.user_id
         WHERE pm.project_id = $1`,
        [projectId]
    );
    return res.rows;
};

const updateMemberSkills = async (projectId, userId, skills) => {
    const res = await pool.query(
        `UPDATE project_members SET skills = $3
         WHERE project_id = $1 AND user_id = $2
         RETURNING user_id, role, skills`,
        [projectId, userId, skills]
    );
    return res.rows[0] ?? null;
};

const isMember = async (projectId, userId) => {
    const res = await pool.query(
        `SELECT 1 FROM project_members WHERE project_id = $1 AND user_id = $2`,
        [projectId, userId]
    );
    return res.rows.length > 0;
};

const addMember = async (projectId, userId, role = 'developer') => {
    const res = await pool.query(
        `INSERT INTO project_members (project_id, user_id, role) VALUES ($1, $2, $3) RETURNING *`,
        [projectId, userId, role]
    );
    return res.rows[0];
};

const findProjectPM = async (projectId) => {
    const res = await pool.query(
        `SELECT user_id FROM project_members WHERE project_id = $1 AND role = 'PM'`,
        [projectId]
    );
    return res.rows[0]?.user_id ?? null;
};

// 6-character uppercase alphanumeric code, no ambiguous chars (0/O, 1/I)
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const generateCode = () =>
    Array.from({ length: 6 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join('');

const createInviteCode = async (projectId) => {
    // Retry on the rare unique-code collision
    for (let attempt = 0; attempt < 5; attempt++) {
        const code = generateCode();
        try {
            const res = await pool.query(
                `INSERT INTO invite_tokens (token, project_id, code, expires_at)
                 VALUES ($1, $2, $3, NOW() + INTERVAL '48 hours')
                 RETURNING *`,
                [randomUUID(), projectId, code]
            );
            return res.rows[0];
        } catch (e) {
            if (e.code !== '23505') throw e; // not a unique violation
        }
    }
    throw new Error('Could not generate a unique invite code, please try again');
};

const findValidInviteByCode = async (code) => {
    const res = await pool.query(
        `SELECT * FROM invite_tokens
         WHERE code = $1 AND used = false AND expires_at > NOW()`,
        [code.toUpperCase()]
    );
    return res.rows[0] ?? null;
};

// Atomically marks code used + inserts member so two simultaneous joins can't both succeed
const joinByCode = async (code, projectId, userId) => {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        await client.query(
            `UPDATE invite_tokens SET used = true WHERE code = $1`,
            [code.toUpperCase()]
        );
        await client.query(
            `INSERT INTO project_members (project_id, user_id, role) VALUES ($1, $2, 'developer')`,
            [projectId, userId]
        );
        await client.query('COMMIT');
    } catch (e) {
        await client.query('ROLLBACK');
        throw e;
    } finally {
        client.release();
    }
};

const update = async (projectId, { name, description }) => {
    const res = await pool.query(
        `UPDATE projects
         SET name = COALESCE($1, name), description = COALESCE($2, description)
         WHERE project_id = $3 RETURNING *`,
        [name, description, projectId]
    );
    if (!res.rows.length) throw new Error('Project not found');
    return res.rows[0];
};

const remove = async (projectId) => {
    await pool.query(`DELETE FROM projects WHERE project_id = $1`, [projectId]);
};

const updateMemberRole = async (projectId, memberId, role) => {
    const valid = ['PM', 'developer'];
    if (!valid.includes(role)) throw new Error('Role must be PM or developer');
    const res = await pool.query(
        `UPDATE project_members SET role = $1 WHERE project_id = $2 AND user_id = $3 RETURNING *`,
        [role, projectId, memberId]
    );
    if (!res.rows.length) throw new Error('Member not found');
    return res.rows[0];
};

// A task belongs to a project through EITHER its sprint OR its story->epic.
// This shared predicate covers both so backlog (unsprinted) tasks still count.
const PROJECT_TASKS_FROM = `
    FROM tasks t
    LEFT JOIN sprints s  ON t.sprint_id = s.sprint_id
    LEFT JOIN stories st ON t.story_id  = st.story_id
    LEFT JOIN epics e    ON st.epic_id  = e.epic_id
`;
const PROJECT_TASKS_WHERE = `(s.project_id = $1 OR e.project_id = $1)`;

const getActivities = async (projectId) => {
    const res = await pool.query(
        `SELECT t.task_id, t.title, t.status, t.updated_at, u.full_name AS actor_name
         ${PROJECT_TASKS_FROM}
         LEFT JOIN users u ON t.assigned_to = u.user_id
         WHERE ${PROJECT_TASKS_WHERE}
         ORDER BY t.updated_at DESC
         LIMIT 20`,
        [projectId]
    );
    return res.rows;
};

const getMetrics = async (projectId) => {
    const [taskRes, epicRes, memberRes] = await Promise.all([
        pool.query(
            `SELECT COUNT(*) AS total,
                    COUNT(*) FILTER (WHERE t.status = 'done')        AS done,
                    COUNT(*) FILTER (WHERE t.status = 'in_progress') AS in_progress
             ${PROJECT_TASKS_FROM}
             WHERE ${PROJECT_TASKS_WHERE}`,
            [projectId]
        ),
        pool.query(`SELECT COUNT(*) AS count FROM epics WHERE project_id = $1`, [projectId]),
        pool.query(`SELECT COUNT(*) AS count FROM project_members WHERE project_id = $1`, [projectId]),
    ]);

    const { total, done, in_progress } = taskRes.rows[0];
    const t = parseInt(total) || 0;
    const d = parseInt(done)  || 0;
    return {
        total_tasks:      t,
        done_tasks:       d,
        in_progress_tasks: parseInt(in_progress) || 0,
        progress_percent: t > 0 ? Math.round((d / t) * 100) : 0,
        epic_count:       parseInt(epicRes.rows[0].count)   || 0,
        member_count:     parseInt(memberRes.rows[0].count) || 0,
    };
};

// Full Work Breakdown Structure: project -> epics -> stories -> tasks (nested)
const getWBS = async (projectId) => {
    const res = await pool.query(
        `SELECT e.epic_id, e.title AS epic_title, e.description AS epic_description,
                st.story_id, st.title AS story_title, st.story_points, st.acceptance_criteria,
                t.task_id, t.title AS task_title, t.status AS task_status,
                t.estimated_hours, t.assigned_to
         FROM epics e
         LEFT JOIN stories st ON e.epic_id = st.epic_id
         LEFT JOIN tasks t   ON st.story_id = t.story_id
         WHERE e.project_id = $1
         ORDER BY e.created_at, st.created_at, t.task_id`,
        [projectId]
    );

    // Fold the flat join rows into the nested hierarchy
    const epics = new Map();
    for (const r of res.rows) {
        if (!epics.has(r.epic_id)) {
            epics.set(r.epic_id, {
                epic_id: r.epic_id, title: r.epic_title, description: r.epic_description, stories: new Map(),
            });
        }
        const epic = epics.get(r.epic_id);
        if (r.story_id && !epic.stories.has(r.story_id)) {
            epic.stories.set(r.story_id, {
                story_id: r.story_id, title: r.story_title,
                story_points: r.story_points, acceptance_criteria: r.acceptance_criteria, tasks: [],
            });
        }
        if (r.task_id) {
            epic.stories.get(r.story_id).tasks.push({
                task_id: r.task_id, title: r.task_title, status: r.task_status,
                estimated_hours: r.estimated_hours, assigned_to: r.assigned_to,
            });
        }
    }
    return [...epics.values()].map(e => ({ ...e, stories: [...e.stories.values()] }));
};

// Roadmap: sprints in timeline order with their task counts
const getRoadmap = async (projectId) => {
    const res = await pool.query(
        `SELECT s.sprint_id, s.name, s.status, s.start_date, s.end_date,
                COUNT(t.task_id) AS task_count,
                COUNT(t.task_id) FILTER (WHERE t.status = 'done') AS done_count
         FROM sprints s
         LEFT JOIN tasks t ON s.sprint_id = t.sprint_id
         WHERE s.project_id = $1
         GROUP BY s.sprint_id
         ORDER BY s.start_date ASC`,
        [projectId]
    );
    return res.rows;
};

// Generate Plan: bucket approved stories (and their tasks) into sequential sprints.
// Stories are filled into a sprint until pointsPerSprint is reached, then a new
// sprint opens. Sprint dates are spaced by the project's sprint_duration.
const generatePlan = async (projectId, sprintDuration, pointsPerSprint = 20) => {
    const storiesRes = await pool.query(
        `SELECT st.story_id, st.story_points
         FROM stories st
         JOIN epics e ON st.epic_id = e.epic_id
         WHERE e.project_id = $1
         ORDER BY st.created_at`,
        [projectId]
    );
    if (!storiesRes.rows.length) {
        throw new Error('No requirements found. Please approve a backlog before generating a plan.');
    }

    // Greedily bucket story IDs by points
    const buckets = [[]];
    let bucketPoints = 0;
    for (const story of storiesRes.rows) {
        const pts = parseInt(story.story_points) || 0;
        if (bucketPoints > 0 && bucketPoints + pts > pointsPerSprint) {
            buckets.push([]);
            bucketPoints = 0;
        }
        buckets[buckets.length - 1].push(story.story_id);
        bucketPoints += pts;
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const createdSprints = [];
        let cursor = new Date();

        for (let i = 0; i < buckets.length; i++) {
            const start = new Date(cursor);
            const end = new Date(cursor);
            end.setDate(end.getDate() + sprintDuration);

            const sprintRes = await client.query(
                `INSERT INTO sprints (project_id, name, start_date, end_date, status)
                 VALUES ($1, $2, $3, $4, $5) RETURNING *`,
                [
                    projectId,
                    `Sprint ${i + 1}`,
                    start.toISOString().split('T')[0],
                    end.toISOString().split('T')[0],
                    i === 0 ? 'active' : 'planning',
                ]
            );
            const sprint = sprintRes.rows[0];
            createdSprints.push(sprint);

            if (buckets[i].length) {
                await client.query(
                    `UPDATE tasks SET sprint_id = $1, updated_at = NOW()
                     WHERE story_id = ANY($2::uuid[])`,
                    [sprint.sprint_id, buckets[i]]
                );
            }
            cursor = end;
        }

        await client.query('COMMIT');
        return createdSprints;
    } catch (e) {
        await client.query('ROLLBACK');
        throw e;
    } finally {
        client.release();
    }
};

module.exports = {
    create, findByUser, findByIdWithMembers, findMembers,
    isMember, addMember, findProjectPM,
    createInviteCode, findValidInviteByCode, joinByCode,
    update, remove, updateMemberRole, updateMemberSkills, getActivities, getMetrics,
    getWBS, getRoadmap, generatePlan,
};
