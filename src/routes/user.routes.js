const router = require('express').Router();
const ctrl = require('../controllers/user.controller');
const { authenticate } = require('../middleware/auth');
const { allowOnly } = require('../middleware/validate');

// Owner: Ayad (/me). Mounted at /api/users.
router.get('/me', authenticate, ctrl.getMe);
router.patch('/me', authenticate, allowOnly('full_name', 'phone'), ctrl.updateMe);

// ---- Youssef: GET /me/stats (kept above any /:id route) ----
router.get('/me/stats', authenticate, ctrl.getStats);

module.exports = router;
