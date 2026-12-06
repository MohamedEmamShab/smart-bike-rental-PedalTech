// Shape checks that run before a controller: is the input present and well formed?
// Business rules (bike available, QR matches, station not full) stay in services.
// Never trust the client: everything here is checked again by DB constraints.

// Largest value a PostgreSQL INT column holds.
const MAX_INT4 = 2147483647;

// :id-style route params must be positive integers that fit in an INT column,
// otherwise PostgreSQL would fail with 22P02 (not a number) or 22003 (too big).
const validateId = (param = 'id') => (req, res, next) =>
  /^[1-9]\d{0,9}$/.test(req.params[param]) && Number(req.params[param]) <= MAX_INT4
    ? next()
    : res.status(400).json({ error: `Invalid ${param}` });

// Required body fields must be present and not empty strings.
const requireBody = (...fields) => (req, res, next) => {
  const body = req.body || {};
  const missing = fields.filter((f) => body[f] === undefined || body[f] === null || body[f] === '');
  return missing.length
    ? res.status(400).json({ error: 'Missing fields', fields: missing })
    : next();
};

// Rejects any body field that is not in the whitelist (stops clients from
// sending role, password_hash, etc. to an update endpoint).
const allowOnly = (...fields) => (req, res, next) => {
  const extra = Object.keys(req.body || {}).filter((f) => !fields.includes(f));
  return extra.length
    ? res.status(400).json({ error: 'Fields not allowed', fields: extra })
    : next();
};

// ---- Small reusable checks for services/validators (return true when valid) ----
const isEmail = (v) => typeof v === 'string' && v.length <= 255 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const isIsoDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
  && !Number.isNaN(Date.parse(`${v}T00:00:00Z`))
  && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v); // rejects 2005-02-31
// Length in characters as PostgreSQL's VARCHAR(n) counts them: [...s] splits by code
// point, so an emoji counts as 1 (s.length would count it as 2 and reject valid input).
const isNonEmptyString = (v, max) => {
  if (typeof v !== 'string') return false;
  const chars = [...v.trim()].length;
  return chars > 0 && chars <= max;
};

// ---- Owners add their own validators below, each in their own block ----

module.exports = { validateId, requireBody, allowOnly, isEmail, isIsoDate, isNonEmptyString };
