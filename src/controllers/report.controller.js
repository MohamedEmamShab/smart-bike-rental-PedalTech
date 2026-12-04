const reportService = require('../services/report.service');

// Controllers read req, call a service, send res. No SQL here.
async function create(req, res) {
  // Express 5 leaves req.body undefined when the request has no JSON body.
  const report = await reportService.create(req.user.id, req.body || {});
  res.status(201).json(report);
}

async function list(req, res) {
  res.json(await reportService.list(req.query.status));
}

module.exports = { create, list };
