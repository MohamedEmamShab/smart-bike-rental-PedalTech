const router = require('express').Router();
const ctrl = require('../controllers/station.controller');
const { authenticate, authorize } = require('../middleware/auth');
const { requireBody, allowOnly } = require('../middleware/validate');

// Owner: Ahmed Kenawy. Mounted at /api/stations by routes/index.js.
// GET /api/stations - list stations with available bikes
router.get('/', authenticate, ctrl.list);

// POST /api/stations - create a station (admin only)
router.post(
  '/',
  authenticate,
  authorize('admin'),
  allowOnly('name', 'latitude', 'longitude', 'capacity'),
  requireBody('name', 'latitude', 'longitude', 'capacity'),
  ctrl.create
);

module.exports = router;
