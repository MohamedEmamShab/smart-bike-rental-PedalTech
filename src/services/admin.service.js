const pool = require('../config/db');

// GET /api/admin/stats: one JSON object for the admin dashboard (US-019, US-035).
// The queries are independent, so they run in parallel with Promise.all.
// ::int and ::float casts make JSON contain numbers, not strings.
async function getStats() {
  const [byStatus, active, today, totals, openReports, stations] = await Promise.all([
    // Grouping by status (instead of listing statuses) keeps working if a status is added.
    pool.query('SELECT status, COUNT(*)::int AS count FROM bikes GROUP BY status'),
    pool.query("SELECT COUNT(*)::int AS count FROM rentals WHERE status = 'active'"),
    // "Today" starts at midnight in the database server's time zone.
    pool.query("SELECT COUNT(*)::int AS count FROM rentals WHERE start_time >= date_trunc('day', NOW())"),
    pool.query(
      `SELECT COALESCE(SUM(distance_km), 0)::float AS total_km,
              COALESCE(SUM(co2_saved_g), 0)::float AS total_co2_g
       FROM rentals WHERE status = 'completed'`,
    ),
    pool.query("SELECT COUNT(*)::int AS count FROM damage_reports WHERE status = 'reported'"),
    pool.query(
      `SELECT s.station_id, s.name, s.capacity,
              COUNT(b.bike_id)::int AS docked_bikes,
              (COUNT(b.bike_id) FILTER (WHERE b.status = 'available'))::int AS available_bikes
       FROM stations s
       LEFT JOIN bikes b ON b.station_id = s.station_id
       GROUP BY s.station_id
       ORDER BY s.station_id`,
    ),
  ]);

  return {
    bikes_by_status: Object.fromEntries(byStatus.rows.map((r) => [r.status, r.count])),
    active_rentals: active.rows[0].count,
    rides_today: today.rows[0].count,
    total_km: totals.rows[0].total_km,
    total_co2_g: totals.rows[0].total_co2_g,
    open_reports: openReports.rows[0].count,
    station_occupancy: stations.rows,
  };
}

module.exports = { getStats };
