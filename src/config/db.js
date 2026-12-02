const { Pool } = require('pg');

// One shared connection pool for the whole API. Services import this and call
// pool.query(sql, [values]) with $1, $2 placeholders; never concatenate SQL.
module.exports = new Pool({ connectionString: process.env.DATABASE_URL });
