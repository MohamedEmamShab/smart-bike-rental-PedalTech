require('dotenv').config();
const app = require('./app');
const pool = require('./config/db');

const PORT = process.env.PORT || 3000;

for (const name of ['DATABASE_URL', 'JWT_SECRET']) {
  if (!process.env[name]) {
    console.error(`Missing ${name} in .env (copy .env.example to .env and fill it in)`);
    process.exit(1);
  }
}

// Fail fast if the PostgreSQL server that pgAdmin shows is unreachable.
pool.query('SELECT NOW()')
  .then(() => app.listen(PORT, () => console.log(`API on :${PORT}`)))
  .catch((err) => {
    console.error('DB connection failed:', err.message);
    process.exit(1);
  });
