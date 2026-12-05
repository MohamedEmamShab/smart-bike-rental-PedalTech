const bikeService = require('../services/bike.service');

async function list(req, res) {
  res.json(await bikeService.listBikes(req.query));
}

async function create(req, res) {
  res.status(201).json(await bikeService.createBike(req.body || {}));
}

async function setStatus(req, res) {
  res.json(await bikeService.setStatus(Number(req.params.id), req.body.status));
}

module.exports = { list, create, setStatus };
