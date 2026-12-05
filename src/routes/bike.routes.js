const router = require('express').Router();

// Owner: Asser (list/create/status), Ahmed (unlock), Youssef (lock-status, location). Mounted at /api/bikes by routes/index.js.
// Endpoints to add (see the work plan, section 4):
//   GET   /                JWT     list / filter bikes                     (Asser)
//   POST  /                admin   add bike + QR code                      (Asser)
//   PATCH /:id/status      admin   maintenance / available                 (Asser)
//   POST  /:id/unlock      rider   open lock, start trip                   (Ahmed)
//   GET   /:id/lock-status device  lock: open or shut?                     (Youssef)
//   POST  /:id/location    device  bike sends lat, lng                     (Youssef)
//   GET   /:id/location    JWT     app reads lat, lng                      (Youssef)
// Each owner adds their routes in their own commented block below.

// ---- Youssef: lock-status, location ----
const lockCtrl = require('../controllers/lock.controller');
const { deviceAuth } = require('../middleware/deviceAuth');
const { authenticate: authenticateJwt } = require('../middleware/auth');
const { validateId: validateBikeId, requireBody: requireLocationBody } = require('../middleware/validate');

router.get('/:id/lock-status', deviceAuth, validateBikeId(), lockCtrl.getLockStatus);
router.post('/:id/location', deviceAuth, validateBikeId(), requireLocationBody('lat', 'lng'), lockCtrl.postLocation);
router.get('/:id/location', authenticateJwt, validateBikeId(), lockCtrl.getLocation);

module.exports = router;