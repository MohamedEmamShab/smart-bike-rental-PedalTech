const router = require('express').Router();

// Every module's router is mounted here once, so nobody needs to edit this file.
// Owners fill in their own *.routes.js file.
router.use('/auth', require('./auth.routes'));        // Ayad
router.use('/users', require('./user.routes'));       // Ayad (/me), Youssef (/me/stats)
router.use('/stations', require('./station.routes')); // Asser
router.use('/bikes', require('./bike.routes'));       // Asser, Ahmed (unlock), Youssef (lock-status, location)
router.use('/rentals', require('./rental.routes'));   // Ahmed
router.use('/reports', require('./report.routes'));   // Ewan
router.use('/admin', require('./admin.routes'));      // Ewan

module.exports = router;
