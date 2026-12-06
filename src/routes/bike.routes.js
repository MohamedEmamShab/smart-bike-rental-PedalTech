const router = require('express').Router();

// Owner: Asser (list/create/status), Ayad (unlock, took over Kenawy's part), Youssef (lock-status, location). Mounted at /api/bikes by routes/index.js.
// Endpoints to add (see the work plan, section 4):
//   GET   /                JWT     list / filter bikes                     (Asser)
//   POST  /                admin   add bike + QR code                      (Asser)
//   PATCH /:id/status      admin   maintenance / available                 (Asser)
//   POST  /:id/unlock      rider   open lock, start trip                   (Ayad)
//   GET   /:id/lock-status device  lock: open or shut?                     (Youssef)
//   POST  /:id/location    device  bike sends lat, lng                     (Youssef)
//   GET   /:id/location    JWT     app reads lat, lng                      (Youssef)
// Each owner adds their routes in their own commented block below.

// ---- Asser: bikes ----
const bikeCtrl = require('../controllers/bike.controller');
const bikeAuth = require('../middleware/auth');
const bikeValidate = require('../middleware/validate');

router.get(
  '/',
  bikeAuth.authenticate,
  bikeCtrl.list,
);

router.post(
  '/',
  bikeAuth.authenticate,
  bikeAuth.authorize('admin'),
  bikeValidate.allowOnly('station_id', 'lock_device_id'),
  bikeCtrl.create,
);

router.patch(
  '/:id/status',
  bikeAuth.authenticate,
  bikeAuth.authorize('admin'),
  bikeValidate.validateId(),
  bikeValidate.allowOnly('status'),
  bikeValidate.requireBody('status'),
  bikeCtrl.setStatus,
);
// ---- end of Asser: bikes ----

// ---- Youssef: lock-status, location ----
const lockCtrl = require('../controllers/lock.controller');
const { deviceAuth } = require('../middleware/deviceAuth');
const { authenticate: authenticateJwt } = require('../middleware/auth');
const { validateId: validateBikeId, requireBody: requireLocationBody } = require('../middleware/validate');

router.get('/:id/lock-status', deviceAuth, validateBikeId(), lockCtrl.getLockStatus);
router.post('/:id/location', deviceAuth, validateBikeId(), requireLocationBody('lat', 'lng'), lockCtrl.postLocation);
router.get('/:id/location', authenticateJwt, validateBikeId(), lockCtrl.getLocation);

// ---- Unlock (Ayad, took over Kenawy's part) ----
// This block requires what it needs under its own names, so it doesn't clash
// with the imports Asser and Youssef add at the top of the file.
const rentalCtrl = require('../controllers/rental.controller');
const unlockAuth = require('../middleware/auth');
const unlockValidate = require('../middleware/validate');

router.post(
  '/:id/unlock',
  unlockAuth.authenticate,
  unlockAuth.authorize('rider'),
  unlockValidate.validateId(),
  unlockValidate.requireBody('qr_payload'), // the text read from the bike's QR code
  rentalCtrl.unlock,
); // start a ride
// ---- end of Unlock block ----

module.exports = router;
