const stationService = require('../services/station.service');

// GET /api/stations
async function list(req, res, next) {
  try {
    const stations = await stationService.list();
    res.status(200).json(stations);
  } catch (err) {
    next(err);
  }
}

// POST /api/stations
async function create(req, res, next) {
  try {
    const station = await stationService.create(req.body);
    res.status(201).json(station);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  list,
  create,
};
