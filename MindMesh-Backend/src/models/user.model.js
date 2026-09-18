const { pool } = require('../config/pg');

const createUser = async (fullName, email, passwordHash) => {
    const res = await pool.query(
        `INSERT INTO users (full_name, email, password_hash)
         VALUES ($1, $2, $3)
         RETURNING user_id, full_name, email, created_at`,
        [fullName, email, passwordHash]
    );
    return res.rows[0];
};

const getUserByEmail = async (email) => {
    const res = await pool.query(`SELECT * FROM users WHERE email = $1`, [email]);
    return res.rows[0];
};

const getUserById = async (userId) => {
    const res = await pool.query(
        `SELECT user_id, full_name, email, created_at FROM users WHERE user_id = $1`,
        [userId]
    );
    return res.rows[0];
};

// Search registered users by email or name (for member invites)
const searchByEmail = async (query, limit = 8) => {
    const res = await pool.query(
        `SELECT user_id, full_name, email FROM users
         WHERE email ILIKE $1 OR full_name ILIKE $1
         ORDER BY email
         LIMIT $2`,
        [`%${query}%`, limit]
    );
    return res.rows;
};

const updateUser = async (userId, fields) => {
    const allowed = ['full_name', 'email'];
    const filtered = Object.fromEntries(Object.entries(fields).filter(([k]) => allowed.includes(k)));
    if (!Object.keys(filtered).length) throw new Error('No valid fields to update');

    const keys = Object.keys(filtered).map((k, i) => `${k} = $${i + 2}`).join(', ');
    const values = Object.values(filtered);

    const res = await pool.query(
        `UPDATE users SET ${keys} WHERE user_id = $1 RETURNING user_id, full_name, email, created_at`,
        [userId, ...values]
    );
    return res.rows[0];
};

// Includes password_hash — for verifying the current password on change
const getAuthById = async (userId) => {
    const res = await pool.query(
        `SELECT user_id, email, password_hash FROM users WHERE user_id = $1`,
        [userId]
    );
    return res.rows[0];
};

const updatePassword = async (userId, passwordHash) => {
    await pool.query(`UPDATE users SET password_hash = $1 WHERE user_id = $2`, [passwordHash, userId]);
};

const deleteUser = async (userId) => {
    await pool.query(`DELETE FROM users WHERE user_id = $1`, [userId]);
};

module.exports = {
    createUser, getUserByEmail, getUserById, searchByEmail, updateUser,
    getAuthById, updatePassword, deleteUser,
};
