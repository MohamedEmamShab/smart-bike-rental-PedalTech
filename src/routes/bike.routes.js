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

module.exports = router;
