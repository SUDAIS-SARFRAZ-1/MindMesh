const { Pool } = require('pg');

// 1. Initialize the Connection Pool
// We use DATABASE_URL which is standard for cloud providers like Neon, Render, or Supabase.
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    // Cloud databases require SSL. This configuration allows Node to connect securely.
    ssl: {
        rejectUnauthorized: false
    },
    max: 10,                          // pool size
    idleTimeoutMillis: 30_000,        // close idle clients after 30s (before Neon does)
    connectionTimeoutMillis: 10_000,  // fail fast if a connection can't be acquired
    keepAlive: true,                  // TCP keepalive to detect dead sockets
});

// 2. Handle unexpected errors on idle clients.
// Neon (serverless Postgres) routinely terminates idle connections — that's
// normal. The pool discards the dead client and creates a fresh one on the next
// query, so we just LOG and keep running. (Previously this called
// process.exit(-1), which crashed the whole backend on every idle drop.)
pool.on('error', (err) => {
    console.warn('[pg] idle client connection dropped (pool will recover):', err.message);
});

// Idempotent, additive migrations applied on every boot. Safe to re-run.
const runMigrations = async (client) => {
    // Per-project member skills (comma-separated tags) — powers skill-based auto-assign
    await client.query(
        `ALTER TABLE project_members ADD COLUMN IF NOT EXISTS skills TEXT DEFAULT ''`
    );
    // Task description (the live tasks table predates this column)
    await client.query(
        `ALTER TABLE tasks ADD COLUMN IF NOT EXISTS description TEXT DEFAULT ''`
    );
};

// 3. Connection Test Function (Called in server.js)
const connectPG = async () => {
    try {
        const client = await pool.connect();
        console.log('🐘 Successfully connected to PostgreSQL Database (Users & Relational Data)');
        await runMigrations(client);
        console.log('🐘 Migrations applied (project_members.skills, tasks.description)');
        client.release(); // Always release the client back to the pool
    } catch (err) {
        console.error('❌ Error connecting to PostgreSQL:');
        console.error(err.message);
        throw err; // Throw error to stop server.js from booting if DB is down
    }
};

// 4. Export the pool for making queries and the connect function for initialization
module.exports = {
    pool,
    connectPG
};