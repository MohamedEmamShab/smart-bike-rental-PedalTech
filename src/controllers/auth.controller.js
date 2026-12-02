const authService = require('../services/auth.service');

// Controllers read req, call a service, send res. No SQL here.
async function register(req, res) {
  const user = await authService.register(req.body);
  res.status(201).json({ user });
}

async function login(req, res) {
  const result = await authService.login(req.body);
  res.json(result);
}

module.exports = { register, login };
