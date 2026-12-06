const lockService = require('../services/lock.service');

async function getLockStatus(req, res) {
  res.json(await lockService.getLockStatus(Number(req.params.id)));
}

async function postLocation(req, res) {
  const { lat, lng } = req.body;
  res.status(200).json(await lockService.recordLocation(Number(req.params.id), lat, lng));
}

async function getLocation(req, res) {
  res.json(await lockService.getLocation(Number(req.params.id)));
}

module.exports = { getLockStatus, postLocation, getLocation };
