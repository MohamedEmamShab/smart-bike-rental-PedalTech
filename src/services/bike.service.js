const pool = require('../config/db');
const HttpError = require('../utils/httpError');

const BIKE_STATUSES = ['available', 'rented', 'broken', 'stolen', 'maintenance'];

function toPositiveInt(value) {
  const number = typeof value === 'string' && /^[1-9]\d{0,9}$/.test(value)
    ? Number(value)
    : value;
  return Number.isInteger(number) && number > 0 && number <= 2147483647 ? number : null;
}

async function inTransaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function listBikes(filters) {
  const status = filters.status;
  const stationId = filters.station_id;

  if (status !== undefined && !BIKE_STATUSES.includes(status)) {
    throw new HttpError(400, 'Invalid status');
  }

  let parsedStationId = null;
  if (stationId !== undefined) {
    parsedStationId = toPositiveInt(stationId);
    if (parsedStationId === null) {
      throw new HttpError(400, 'station_id must be a positive whole number');
    }
  }

  const conditions = [];
  const values = [];
  if (status !== undefined) {
    values.push(status);
    conditions.push(`status = $${values.length}`);
  }
  if (parsedStationId !== null) {
    values.push(parsedStationId);
    conditions.push(`station_id = $${values.length}`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const { rows } = await pool.query(
    `SELECT bike_id, station_id, status, is_locked,
            lat::float AS lat, lng::float AS lng
     FROM bikes
     ${where}
     ORDER BY bike_id`,
    values,
  );
  return rows;
}

async function createBike(body) {
  const stationId = body.station_id === undefined
    ? null
    : toPositiveInt(body.station_id);
  if (body.station_id !== undefined && stationId === null) {
    throw new HttpError(400, 'station_id must be a positive whole number');
  }

  if (body.lock_device_id !== undefined
      && (typeof body.lock_device_id !== 'string'
          || body.lock_device_id.trim().length === 0
          || body.lock_device_id.length > 50)) {
    throw new HttpError(400, 'lock_device_id must be a non-empty string of at most 50 characters');
  }

  const lockDeviceId = body.lock_device_id === undefined
    ? null
    : body.lock_device_id.trim();

  const crypto = require('crypto');
  const QRCode = require('qrcode');
  const qrCode = `PT-${crypto.randomUUID()}`;
  const qrDataUrl = await QRCode.toDataURL(qrCode);

  return inTransaction(async (db) => {
    let station = null;
    if (stationId !== null) {
      const result = await db.query(
        `SELECT station_id, capacity, status,
                latitude::float AS lat, longitude::float AS lng
         FROM stations WHERE station_id = $1 FOR UPDATE`,
        [stationId],
      );
      station = result.rows[0];
      if (!station) throw new HttpError(404, 'Station not found');
      if (station.status !== 'active') {
        throw new HttpError(409, 'Station is not active');
      }

      const { rows: [{ docked }] } = await db.query(
        'SELECT COUNT(*)::int AS docked FROM bikes WHERE station_id = $1',
        [stationId],
      );
      if (docked >= station.capacity) throw new HttpError(409, 'Station is full');
    }

    const insert = stationId === null
      ? `INSERT INTO bikes
           (qr_code, qr_data_url, lock_device_id, is_locked, status)
         VALUES ($1, $2, $3, TRUE, 'available')
         RETURNING bike_id, station_id, qr_code, qr_data_url, lock_device_id,
                   is_locked, status, lat::float AS lat, lng::float AS lng,
                   location_updated_at, created_at`
      : `INSERT INTO bikes
           (station_id, qr_code, qr_data_url, lock_device_id, is_locked, status,
            lat, lng, location_updated_at)
         VALUES ($1, $2, $3, $4, TRUE, 'available', $5, $6, NOW())
         RETURNING bike_id, station_id, qr_code, qr_data_url, lock_device_id,
                   is_locked, status, lat::float AS lat, lng::float AS lng,
                   location_updated_at, created_at`;

    const values = stationId === null
      ? [qrCode, qrDataUrl, lockDeviceId]
      : [stationId, qrCode, qrDataUrl, lockDeviceId, station.lat, station.lng];

    const { rows: [bike] } = await db.query(insert, values);
    return bike;
  });
}

async function setStatus(bikeId, status) {
  if (!['maintenance', 'available'].includes(status)) {
    throw new HttpError(400, 'Status must be maintenance or available');
  }

  const { rows: [bike] } = await pool.query(
    'SELECT bike_id, status FROM bikes WHERE bike_id = $1',
    [bikeId],
  );
  if (!bike) throw new HttpError(404, 'Bike not found');
  if (bike.status === 'rented') {
    throw new HttpError(409, 'Cannot change status while bike is rented');
  }

  const { rows: [updated] } = await pool.query(
    `UPDATE bikes SET status = $2
     WHERE bike_id = $1
     RETURNING bike_id, station_id, status, is_locked,
               lat::float AS lat, lng::float AS lng, location_updated_at, created_at`,
    [bikeId, status],
  );
  return updated;
}

module.exports = { listBikes, createBike, setStatus, toPositiveInt };
