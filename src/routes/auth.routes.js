const router = require('express').Router();
const { rateLimit } = require('express-rate-limit');
const ctrl = require('../controllers/auth.controller');
const { requireBody } = require('../middleware/validate');

// Brute-force protection: at most 20 login/register attempts per IP per 15 minutes (429 after).
// Skipped in tests so Jest and the Postman Collection Runner never trip it.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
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
