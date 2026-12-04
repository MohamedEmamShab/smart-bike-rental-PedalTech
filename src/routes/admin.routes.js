const router = require('express').Router();
const ctrl = require('../controllers/admin.controller');
const { authenticate, authorize } = require('../middleware/auth');

// Owner: Ewan. Mounted at /api/admin by routes/index.js.
// Every route in this file is admin-only.
router.use(authenticate, authorize('admin'));

router.get('/stats', ctrl.stats); // fleet statistics

module.exports = router;
