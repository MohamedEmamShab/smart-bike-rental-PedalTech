const userService = require('../services/user.service');

async function getMe(req, res) {
  res.json(await userService.getById(req.user.id));
}

async function updateMe(req, res) {
  // Express 5 leaves req.body undefined when the request has no JSON body.
  res.json(await userService.updateProfile(req.user.id, req.body || {}));
}

async function getStats(req, res) {
  res.json(await userService.getStats(req.user.id));
}

module.exports = { getMe, updateMe, getStats };
