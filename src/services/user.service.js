const pool = require('../config/db');
const HttpError = require('../utils/httpError');
const { isNonEmptyString } = require('../middleware/validate');
const { PUBLIC_USER_COLUMNS } = require('./auth.service');

async function getById(userId) {
  const { rows } = await pool.query(
    `SELECT ${PUBLIC_USER_COLUMNS} FROM users WHERE user_id = $1 AND deleted_at IS NULL`,
    [userId],
  );
  if (!rows[0]) throw new HttpError(404, 'User not found');
  return rows[0];
}

// Only full_name and phone can change (allowOnly() already rejected other fields).
// phone may be set to null to remove it.
async function updateProfile(userId, body) {
  const errors = [];
  if (body.full_name !== undefined && !isNonEmptyString(body.full_name, 100)) {
    errors.push('full_name must be 1 to 100 characters');
  }
  if (body.phone !== undefined && body.phone !== null && !isNonEmptyString(body.phone, 20)) {
    errors.push('phone must be at most 20 characters, or null');
  }
  if (body.full_name === undefined && body.phone === undefined) {
    errors.push('send full_name and/or phone');
  }
  if (errors.length) throw new HttpError(400, 'Invalid profile data', errors);

  // COALESCE keeps the old value when a field is not sent; $4 tells us whether
  // phone was sent at all (so an explicit null can clear it).
  const { rows } = await pool.query(
    `UPDATE users
     SET full_name = COALESCE($2, full_name),
         phone     = CASE WHEN $4 THEN $3 ELSE phone END
     WHERE user_id = $1 AND deleted_at IS NULL
     RETURNING ${PUBLIC_USER_COLUMNS}`,
    [userId,
      body.full_name === undefined ? null : body.full_name.trim(),
      body.phone ? body.phone.trim() : null,
      body.phone !== undefined],
  );
  if (!rows[0]) throw new HttpError(404, 'User not found');
  return rows[0];
}

async function getStats(userId) {
  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS total_rides,
            COALESCE(SUM(distance_km), 0)::float AS total_km,
            COALESCE(SUM(co2_saved_g), 0)::float AS total_co2_saved_g,
            COALESCE(SUM(calories_burned), 0)::float AS total_calories,
            -- Same rule as billing (rideMinutes in utils/sustainability.js): every started
            -- minute counts and each ride is at least 1 minute, so stats match the receipts.
            COALESCE(SUM(GREATEST(1, CEIL(EXTRACT(EPOCH FROM (end_time - start_time)) / 60))), 0)::int AS total_minutes
     FROM rentals
     WHERE user_id = $1 AND status = 'completed'`,
    [userId],
  );
  return rows[0];
}

// Used by authenticate() on every request: a token stays valid only while its user
// still exists, is active and has the role written in the token. So a deactivated or
// deleted account, or an admin who was demoted, is locked out at once instead of
// keeping access until the token expires. Primary-key lookup, so it is cheap.
async function isActiveWithRole(userId, role) {
  const { rowCount } = await pool.query(
    `SELECT 1 FROM users
     WHERE user_id = $1 AND role = $2 AND is_active AND deleted_at IS NULL`,
    [userId, role],
  );
  return rowCount === 1;
}

module.exports = { getById, updateProfile, getStats, isActiveWithRole };
