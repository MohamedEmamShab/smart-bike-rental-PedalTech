const jwt = require('jsonwebtoken');

// Authentication: "who are you?"
// Expects the header  Authorization: Bearer <token>  (token issued by POST /api/auth/login).
// On success sets req.user = { id, role } and passes control on; otherwise 401.
function authenticate(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  // The scheme name is case-insensitive (RFC 6750), so "bearer" is accepted too.
  if (scheme?.toLowerCase() !== 'bearer' || !token) {
    return res.status(401).json({ error: 'Missing token' });
  }

  try {
    // verify() checks the signature against JWT_SECRET and rejects expired tokens.
    // Pinning the algorithm stops a token from choosing a weaker one (e.g. "none").
    const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    req.user = { id: payload.sub, role: payload.role };
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

// Authorization: "are you allowed?"
// Use after authenticate, e.g. router.post('/', authenticate, authorize('admin'), ctrl.create).
// A logged-in user with the wrong role gets 403 (not 401: we know who they are).
const authorize = (...roles) => (req, res, next) =>
  req.user && roles.includes(req.user.role)
    ? next()
    : res.status(403).json({ error: 'Forbidden: insufficient role' });

module.exports = { authenticate, authorize };
