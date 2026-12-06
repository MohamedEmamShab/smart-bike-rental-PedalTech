const { Pool } = require('pg');

// One shared connection pool for the whole API. Services import this and call
// pool.query(sql, [values]) with $1, $2 placeholders; never concatenate SQL.
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// An idle connection can break (e.g. PostgreSQL restarts). Without this listener
// that 'error' event would crash the whole API; the pool replaces the connection.
pool.on('error', (err) => console.error('Idle database connection error:', err.message));

module.exports = pool;
