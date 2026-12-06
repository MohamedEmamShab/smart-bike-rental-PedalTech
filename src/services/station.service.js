const pool = require('../config/db');
const HttpError = require('../utils/httpError');
const { isNonEmptyString } = require('../middleware/validate');

// GET /api/stations
// List stations with available and docked bike counts.
async function list() {
  const { rows } = await pool.query(`
    SELECT
      s.station_id,
      s.name,
      s.latitude::float AS latitude,
      s.longitude::float AS longitude,
      s.capacity,
      s.status,
      COUNT(b.bike_id) FILTER (
        WHERE b.status = 'available'
      )::int AS available_bikes,
      COUNT(b.bike_id)::int AS docked_bikes
    FROM stations s
    LEFT JOIN bikes b ON b.station_id = s.station_id
    GROUP BY s.station_id
    ORDER BY s.station_id
  `);

  return rows;
}

// POST /api/stations
// Validate input and create a new station.
async function create(body) {
  const { name, latitude, longitude, capacity } = body;

  if (!isNonEmptyString(name, 100)) {
    throw new HttpError(400, 'Name must be 1-100 characters');
  }

  if (
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90
  ) {
    throw new HttpError(400, 'Latitude must be between -90 and 90');
  }

  if (
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180
  ) {
    throw new HttpError(400, 'Longitude must be between -180 and 180');
  }

  if (
    !Number.isInteger(capacity) ||
    capacity <= 0 ||
    capacity > 2147483647
  ) {
    throw new HttpError(400, 'Capacity must be a positive whole number');
  }

  const { rows } = await pool.query(
    `INSERT INTO stations (name, latitude, longitude, capacity)
     VALUES ($1, $2, $3, $4)
     RETURNING
       station_id,
       name,
       latitude::float AS latitude,
       longitude::float AS longitude,
       capacity,
       status`,
    [name.trim(), latitude, longitude, capacity]
  );

  return rows[0];
}

module.exports = {
  list,
  create,
};
