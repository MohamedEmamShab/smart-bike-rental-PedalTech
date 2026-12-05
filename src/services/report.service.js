const pool = require('../config/db');
const HttpError = require('../utils/httpError');
const { isNonEmptyString } = require('../middleware/validate');

// Allowed values of damage_reports.status (same as the CHECK in the schema).
const REPORT_STATUSES = ['reported', 'verified', 'rejected'];
const MAX_DESCRIPTION = 1000;
const MAX_INT4 = 2147483647; // largest value PostgreSQL's INT column accepts

// Accepts 5 or "5". Rejects 0, -1, 1.5, "abc", null and numbers too big for INT.
function toPositiveInt(value) {
  const n = typeof value === 'string' && /^[1-9]\d{0,9}$/.test(value) ? Number(value) : value;
  return Number.isInteger(n) && n > 0 && n <= MAX_INT4 ? n : null;
}

// POST /api/reports: any logged-in user reports a damaged bike (US-012).
// The report starts as 'reported'; an admin verifies it later (US-031).
// We do NOT change the bike's status here, otherwise any rider could take any
// bike out of service just by posting a report.
async function create(userId, body) {
  const errors = [];
  const bikeId = toPositiveInt(body.bike_id);
  if (bikeId === null) errors.push('bike_id must be a positive whole number');
  if (!isNonEmptyString(body.description, MAX_DESCRIPTION)) {
    errors.push(`description must be 1 to ${MAX_DESCRIPTION} characters`);
  }
  let rentalId = null;
  if (body.rental_id !== undefined && body.rental_id !== null) {
    rentalId = toPositiveInt(body.rental_id);
    if (rentalId === null) errors.push('rental_id must be a positive whole number');
  }
  if (errors.length) throw new HttpError(400, 'Invalid report data', errors);

  const bike = await pool.query('SELECT 1 FROM bikes WHERE bike_id = $1', [bikeId]);
  if (bike.rowCount === 0) throw new HttpError(404, 'Bike not found');

  // An optional rental must exist and be the reporter's own ride of this bike.
  if (rentalId !== null) {
    const { rows } = await pool.query(
      'SELECT user_id, bike_id FROM rentals WHERE rental_id = $1',
      [rentalId],
    );
    if (!rows[0]) throw new HttpError(404, 'Rental not found');
    if (Number(rows[0].user_id) !== Number(userId) || Number(rows[0].bike_id) !== bikeId) {
      throw new HttpError(400, 'rental_id must be your own rental of this bike');
    }
  }

  const { rows } = await pool.query(
    `INSERT INTO damage_reports (bike_id, rental_id, reported_by, description)
     VALUES ($1, $2, $3, $4)
     RETURNING damage_report_id, bike_id, rental_id, reported_by, description, status, created_at`,
    [bikeId, rentalId, userId, body.description.trim()],
  );
  return rows[0];
}

// GET /api/reports (admin): newest first, with the reporter's name.
// Optional ?status= filter, checked against a whitelist (never put raw input in SQL).
async function list(status) {
  if (status !== undefined && !REPORT_STATUSES.includes(status)) {
    throw new HttpError(400, `status must be one of: ${REPORT_STATUSES.join(', ')}`);
  }
  const { rows } = await pool.query(
    `SELECT r.damage_report_id, r.bike_id, b.qr_code, r.rental_id,
            r.reported_by, u.full_name AS reporter_name,
            r.description, r.status, r.created_at, r.verified_by, r.verified_at
     FROM damage_reports r
     JOIN users u ON u.user_id = r.reported_by
     JOIN bikes b ON b.bike_id = r.bike_id
     WHERE ($1::text IS NULL OR r.status = $1)
     ORDER BY r.created_at DESC, r.damage_report_id DESC`,
    [status === undefined ? null : status],
  );
  return rows;
}

module.exports = { create, list, toPositiveInt, REPORT_STATUSES };
