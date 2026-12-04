const adminService = require('../services/admin.service');

async function stats(req, res) {
  res.json(await adminService.getStats());
}

module.exports = { stats };
