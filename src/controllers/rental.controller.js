const rentalService = require('../services/rental.service');

// Controllers read req, call a service, send res. No SQL here.

// POST /api/bikes/:id/unlock   body: { qr_payload }
async function unlock(req, res) {
  const rental = await rentalService.unlock(req.user.id, Number(req.params.id), req.body.qr_payload);
  // lock.command tells the bike's smart lock what to do (work plan, section 4).
  res.status(201).json({ rental, lock: { command: 'UNLOCK' } });
}

// POST /api/rentals/:id/end
async function end(req, res) {
  // Express 5 leaves req.body undefined when the request has no JSON body.
  res.json(await rentalService.end(req.user.id, Number(req.params.id), req.body || {}));
}

// GET /api/rentals/history
async function history(req, res) {
  res.json(await rentalService.history(req.user.id));
}

module.exports = { unlock, end, history };
