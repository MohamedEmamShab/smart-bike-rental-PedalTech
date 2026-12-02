// PLACEHOLDER until feature/auth-users is merged: the real authenticate / authorize
// arrive there. Teammates can already import these names and wire their routes;
// until then every protected route answers 501 so nobody mistakes it for working auth.

function authenticate(req, res) {
  res.status(501).json({ error: 'Authentication middleware not implemented yet' });
}

const authorize = () => (req, res) =>
  res.status(501).json({ error: 'Authorization middleware not implemented yet' });

module.exports = { authenticate, authorize };
