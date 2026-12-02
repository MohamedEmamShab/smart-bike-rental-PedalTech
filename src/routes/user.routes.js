const router = require('express').Router();

// Owner: Ayad (/me), Youssef (/me/stats). Mounted at /api/users by routes/index.js.
// Endpoints to add (see the work plan, section 4):
//   GET   /me        JWT  own profile                (Ayad)
//   PATCH /me        JWT  update name, phone         (Ayad)
//   GET   /me/stats  JWT  km, CO2, kcal totals       (Youssef; keep it above any /:id route)

module.exports = router;
