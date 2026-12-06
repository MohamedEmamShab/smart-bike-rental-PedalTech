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
if (!process.env.DEVICE_KEY) {
  console.warn('DEVICE_KEY is not set: lock-status and location requests will all get 401.');
}

// Fail fast if the PostgreSQL server that pgAdmin shows is unreachable.
pool.query('SELECT NOW()')
  .then(() => {
    const server = app.listen(PORT, () => console.log(`API on :${PORT}`));

    // Ctrl+C / stop: finish open requests, then close the database pool.
    const shutdown = () => {
      server.close(() => pool.end().then(() => process.exit(0)));
    };
    process.once('SIGINT', shutdown);
    process.once('SIGTERM', shutdown);
  })
  .catch((err) => {
    console.error('DB connection failed:', err.message);
    process.exit(1);
  });
