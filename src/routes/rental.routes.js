const router = require('express').Router();
const ctrl = require('../controllers/rental.controller');
const { authenticate } = require('../middleware/auth');
const { validateId, requireBody } = require('../middleware/validate');

// Owner: Ayad (took over Kenawy's part). Mounted at /api/rentals by routes/index.js.
// Starting a ride is in bike.routes.js: POST /api/bikes/:id/unlock.
// /history must stay ABOVE any /:id route, otherwise "history" would be read as an id.
router.get('/history', authenticate, ctrl.history);                                         // own past rides
router.post('/:id/end', authenticate, validateId(), requireBody('end_station_id'), ctrl.end); // return the bike, pay

module.exports = router;
