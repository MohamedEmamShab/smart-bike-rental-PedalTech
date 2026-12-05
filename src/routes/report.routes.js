const router = require('express').Router();
const ctrl = require('../controllers/report.controller');
const { authenticate, authorize } = require('../middleware/auth');
const { requireBody } = require('../middleware/validate');

// Owner: Ewan. Mounted at /api/reports by routes/index.js.
router.post('/', authenticate, requireBody('bike_id', 'description'), ctrl.create); // any logged-in user
router.get('/', authenticate, authorize('admin'), ctrl.list);                        // admin only

module.exports = router;
