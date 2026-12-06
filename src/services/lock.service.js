const pool = require('../config/db');
const HttpError = require('../utils/httpError');

// The lock asks "should I be open or shut?": is_locked true -> 'lock', false -> 'unlock'.
async function getLockStatus(bikeId) {
  const { rows } = await pool.query(
    'SELECT bike_id, is_locked FROM bikes WHERE bike_id = $1',
    [bikeId],
  );
  if (!rows[0]) throw new HttpError(404, 'Bike not found');
  return { bike_id: rows[0].bike_id, command: rows[0].is_locked ? 'lock' : 'unlock' };
}

const isNumberIn = (v, min, max) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;

async function recordLocation(bikeId, lat, lng) {
  const errors = [];
  if (!isNumberIn(lat, -90, 90)) errors.push('lat must be a number between -90 and 90');
  if (!isNumberIn(lng, -180, 180)) errors.push('lng must be a number between -180 and 180');
  if (errors.length) throw new HttpError(400, 'Invalid location', errors);

  const bike = await pool.query('SELECT bike_id FROM bikes WHERE bike_id = $1', [bikeId]);
  if (!bike.rows[0]) throw new HttpError(404, 'Bike not found');

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `INSERT INTO bike_locations (bike_id, latitude, longitude)
       VALUES ($1, $2, $3)
       RETURNING latitude::float AS lat, longitude::float AS lng, recorded_at`,
      [bikeId, lat, lng],
    );
    await client.query(
      'UPDATE bikes SET lat = $2, lng = $3, location_updated_at = NOW() WHERE bike_id = $1',
      [bikeId, lat, lng],
    );
    await client.query('COMMIT');
    // Send back what was stored (NUMERIC(9,6) rounds to 6 decimals), not the raw input.
    return { bike_id: bikeId, ...rows[0] };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function getLocation(bikeId) {
  const { rows } = await pool.query(
    'SELECT bike_id, lat::float AS lat, lng::float AS lng, location_updated_at FROM bikes WHERE bike_id = $1',
    [bikeId],
  );
  if (!rows[0]) throw new HttpError(404, 'Bike not found');
  return rows[0];
}

module.exports = { getLockStatus, recordLocation, getLocation };
