const crypto = require('crypto');

// The lock/GPS device has no JWT. It sends a shared secret in x-device-key.
function deviceAuth(req, res, next) {
  const provided = req.headers['x-device-key'];
  const expected = process.env.DEVICE_KEY;
  if (!provided || !expected) {
    return res.status(401).json({ error: 'Invalid device key' });
  }

  const a = Buffer.from(String(provided));
  const b = Buffer.from(expected);
  // timingSafeEqual throws if lengths differ, so check them first.
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ error: 'Invalid device key' });
  }
  return next();
}

module.exports = { deviceAuth };
