const { randomUUID } = require('crypto');
const { pool } = require('../config/pg');

const getByProject = async (projectId) => {
    const res = await pool.query(
        `SELECT e.*,
            COALESCE(
                json_agg(json_build_object(
                    'story_id', s.story_id, 'title', s.title,
                    'story_points', s.story_points, 'acceptance_criteria', s.acceptance_criteria
                ) ORDER BY s.created_at) FILTER (WHERE s.story_id IS NOT NULL),
                '[]'::json
            ) AS stories
         FROM epics e
         LEFT JOIN stories s ON e.epic_id = s.epic_id
         WHERE e.project_id = $1
         GROUP BY e.epic_id
         ORDER BY e.created_at`,
        [projectId]
    );
    return res.rows;
};

const create = async (projectId, { title, description = '' }) => {
    const res = await pool.query(
        `INSERT INTO epics (epic_id, project_id, title, description) VALUES ($1, $2, $3, $4) RETURNING *`,
        [randomUUID(), projectId, title, description]
    );
    return res.rows[0];
};

const update = async (epicId, { title, description }) => {
    const res = await pool.query(
        `UPDATE epics SET title = COALESCE($1, title), description = COALESCE($2, description)
         WHERE epic_id = $3 RETURNING *`,
        [title, description, epicId]
    );
    return res.rows[0];
};

module.exports = { getByProject, create, update };
