const router = require('express').Router();
const { rateLimit } = require('express-rate-limit');
const ctrl = require('../controllers/auth.controller');
const { requireBody } = require('../middleware/validate');

// Brute-force protection: at most 20 FAILED login/register attempts per IP per
// 15 minutes (429 after). Successful ones are not counted, so normal use (and
// running the Postman collections several times) never trips it, while password
// guessing, which fails, still does. Skipped when NODE_ENV=test (Jest).
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skipSuccessfulRequests: true, // a response below 400 does not count
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many attempts, try again in 15 minutes' },
  skip: () => process.env.NODE_ENV === 'test',
});

// Owner: Ayad. Mounted at /api/auth.
router.post('/register', authLimiter,
  requireBody('email', 'password', 'full_name', 'date_of_birth'), ctrl.register);
router.post('/login', authLimiter, requireBody('email', 'password'), ctrl.login);

module.exports = router;
