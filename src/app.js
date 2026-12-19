const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const routes = require('./routes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();
app.set('trust proxy', 1);

// The order matters: each middleware is a filter the request passes through.
app.use(helmet());                          // 1 security headers, hides X-Powered-By
app.use(cors({
  origin: process.env.FRONTEND_URL
    ? process.env.FRONTEND_URL.split(',').map((o) => o.trim())
    : ['http://localhost:5173'],
}));                        // 2 which origins may call us (React in M4)
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));                   // 3 request log: GET /api/bikes 200 4.1 ms
}
app.use(express.json({ limit: '100kb' }));  // 4 body parsing, needed before req.body
// Every endpoint expects a JSON object; express.json() also accepts arrays, so reject them here.
app.use((req, res, next) => (Array.isArray(req.body)
  ? res.status(400).json({ error: 'JSON body must be an object' })
  : next()));
app.use('/api', routes);                    // 5 all routers (rate limiter lives on /auth)
app.use(notFound);                          // 6 unknown route -> 404 JSON
app.use(errorHandler);                      // 7 must be registered LAST

// No listen() here: server.js does that, so Supertest can import app directly.
module.exports = app;
