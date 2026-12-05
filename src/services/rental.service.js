const pool = require('../config/db');
const HttpError = require('../utils/httpError');

// Estimates used for the ride's environmental numbers (shown in /users/me/stats).
const CO2_SAVED_G_PER_KM = 120; // about what an average car emits per km; a bike ride avoids it
const KCAL_PER_KM = 30;          // rough average for casual cycling
const EARTH_RADIUS_KM = 6371;
const MAX_INT4 = 2147483647;     // largest value PostgreSQL's INT column accepts

// Columns sent back for a rental. NUMERIC comes out of pg as a string, so ::float
// turns money and distances into JSON numbers.
const rentalColumns = (r) => `${r}.rental_id, ${r}.user_id, ${r}.bike_id, ${r}.start_station_id,
  ${r}.end_station_id, ${r}.discount_id, ${r}.start_time, ${r}.end_time,
  ${r}.total_cost::float AS total_cost, ${r}.outstanding_amount::float AS outstanding_amount,
  ${r}.distance_km::float AS distance_km, ${r}.co2_saved_g::float AS co2_saved_g,
  ${r}.calories_burned::float AS calories_burned, ${r}.status`;

// ---------------------------------------------------------------------------
// Pure helpers (no database), exported so they can be unit-tested.
// ---------------------------------------------------------------------------

// Accepts 5 or "5". Rejects 0, -1, 1.5, "abc", null and numbers too big for INT.
function toPositiveInt(value) {
  const n = typeof value === 'string' && /^[1-9]\d{0,9}$/.test(value) ? Number(value) : value;
  return Number.isInteger(n) && n > 0 && n <= MAX_INT4 ? n : null;
}

// Great-circle distance between two { lat, lng } points (Haversine formula).
function haversineKm(a, b) {
  const rad = (deg) => (deg * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

// Length of a route through several points (start station, GPS pings, end station).
function pathDistanceKm(points) {
  let km = 0;
  for (let i = 1; i < points.length; i += 1) km += haversineKm(points[i - 1], points[i]);
  return km;
}

// Every started minute counts; even a very short ride is billed as 1 minute.
function rideMinutes(startTime, endTime) {
  return Math.max(1, Math.ceil((new Date(endTime) - new Date(startTime)) / 60000));
}

// Ride Cost Calculation (US-007). Minute m of the ride (1, 2, 3, ...) is billed at
// the tier where from_minute <= m <= to_minute (to_minute NULL = no upper limit).
// With the seed tiers: minutes 1-30 cost 1.00, 31-60 cost 1.50, 61+ cost 2.00.
// Works in whole cents to avoid floating-point rounding errors with money.
function priceCents(minutes, tiers) {
  let cents = 0;
  for (const tier of tiers) {
    const first = Math.max(tier.from_minute, 1);
    const last = Math.min(tier.to_minute ?? minutes, minutes);
    if (last >= first) cents += (last - first + 1) * Math.round(Number(tier.price_per_minute) * 100);
  }
  return cents;
}

// Student Discount (US-009): percentage off, rounded to the nearest cent.
function applyDiscountCents(cents, percentage) {
  return Math.round((cents * (100 - Number(percentage))) / 100);
}

const toMoney = (cents) => (cents / 100).toFixed(2); // what we send to NUMERIC(10,2) columns

// Runs work(client) inside BEGIN/COMMIT; any error rolls everything back.
async function inTransaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// ---------------------------------------------------------------------------
// POST /api/bikes/:id/unlock: start a ride.
// US-003 QR-Code Unlocking, US-010 One-Time Rental,
// US-015 Prevent Two Users from Renting the Same Bike, US-016 One Active Ride per User.
// ---------------------------------------------------------------------------
async function unlock(userId, bikeId, qrPayload) {
  try {
    return await inTransaction(async (db) => {
      // FOR UPDATE locks the bike row until COMMIT, so a second rider trying to
      // unlock the same bike waits here and then sees it is already rented.
      const { rows: [bike] } = await db.query(
        'SELECT bike_id, station_id, status, qr_code FROM bikes WHERE bike_id = $1 FOR UPDATE',
        [bikeId],
      );
      if (!bike) throw new HttpError(404, 'Bike not found');
      // The scanned QR code must belong to this bike, so a rider can't unlock a
      // bike just by guessing its id (US-003).
      if (typeof qrPayload !== 'string' || qrPayload !== bike.qr_code) {
        throw new HttpError(400, 'Invalid or expired QR code');
      }
      if (bike.status !== 'available' || bike.station_id === null) {
        throw new HttpError(409, 'Bike is not available');
      }

      const { rows: [active] } = await db.query(
        "SELECT rental_id FROM rentals WHERE user_id = $1 AND status = 'active'",
        [userId],
      );
      if (active) throw new HttpError(409, 'You already have an active ride');
      // An unpaid balance from earlier rides does NOT block unlocking: it is
      // collected when this ride ends (see end(), US-008).

      const { rows: [rental] } = await db.query(
        `INSERT INTO rentals AS r (user_id, bike_id, start_station_id)
         VALUES ($1, $2, $3)
         RETURNING ${rentalColumns('r')}`,
        [userId, bikeId, bike.station_id],
      );
      // The bike leaves its station and the lock opens (Youssef's lock-status reads is_locked).
      await db.query(
        "UPDATE bikes SET status = 'rented', is_locked = FALSE, station_id = NULL WHERE bike_id = $1",
        [bikeId],
      );
      return rental;
    });
  } catch (err) {
    // Backup for a race the checks above did not catch: the partial unique indexes
    // uq_rentals_one_active_per_bike / _per_user reject a second active rental.
    if (err.code === '23505') throw new HttpError(409, 'Bike is not available or you already have an active ride');
    throw err;
  }
}

// ---------------------------------------------------------------------------
// POST /api/rentals/:id/end: return the bike and pay.
// US-017 Ride Completion Confirmation, US-018 Return-Location Validation,
// US-007 Ride Cost Calculation, US-008 Outstanding Ride Balance, US-011 Start and End Destinations.
// ---------------------------------------------------------------------------
async function end(userId, rentalId, body) {
  const endStationId = toPositiveInt(body.end_station_id);
  if (endStationId === null) throw new HttpError(400, 'end_station_id must be a positive whole number');

  return inTransaction(async (db) => {
    const { rows: [rental] } = await db.query(
      'SELECT rental_id, user_id, bike_id, start_station_id, start_time, status FROM rentals WHERE rental_id = $1 FOR UPDATE',
      [rentalId],
    );
    if (!rental) throw new HttpError(404, 'Rental not found');
    if (Number(rental.user_id) !== Number(userId)) throw new HttpError(403, 'This is not your rental');
    if (rental.status !== 'active') throw new HttpError(409, 'This ride has already ended');

    // Return-Location Validation: the station must exist, be open and have a free dock.
    // Locking the station row stops two riders from taking its last free dock at once.
    const { rows: [station] } = await db.query(
      `SELECT station_id, capacity, status, latitude::float AS lat, longitude::float AS lng
       FROM stations WHERE station_id = $1 FOR UPDATE`,
      [endStationId],
    );
    if (!station) throw new HttpError(404, 'Station not found');
    if (station.status !== 'active') throw new HttpError(409, 'This station is not accepting bikes');
    const { rows: [{ docked }] } = await db.query(
      'SELECT COUNT(*)::int AS docked FROM bikes WHERE station_id = $1',
      [endStationId],
    );
    if (docked >= station.capacity) throw new HttpError(409, 'Station is full');

    // Distance: start station -> GPS pings sent during the ride -> end station.
    const { rows: [start] } = await db.query(
      'SELECT latitude::float AS lat, longitude::float AS lng FROM stations WHERE station_id = $1',
      [rental.start_station_id],
    );
    const { rows: pings } = await db.query(
      `SELECT latitude::float AS lat, longitude::float AS lng FROM bike_locations
       WHERE bike_id = $1 AND recorded_at >= $2
       ORDER BY recorded_at, bike_location_id`,
      [rental.bike_id, rental.start_time],
    );
    const distanceKm = Math.round(pathDistanceKm([start, ...pings, station]) * 1000) / 1000;

    // Cost: tiers, then the best student discount for university members.
    const { rows: [{ now }] } = await db.query('SELECT NOW() AS now');
    const minutes = rideMinutes(rental.start_time, now);
    const { rows: tiers } = await db.query(
      'SELECT from_minute, to_minute, price_per_minute FROM pricing_tiers ORDER BY from_minute',
    );
    let costCents = priceCents(minutes, tiers);
    let discountId = null;
    const { rows: [user] } = await db.query(
      'SELECT is_university_member FROM users WHERE user_id = $1',
      [userId],
    );
    if (user.is_university_member) {
      const { rows: [discount] } = await db.query(
        `SELECT discount_id, percentage FROM discounts
         WHERE is_active AND requires_university_member
         ORDER BY percentage DESC LIMIT 1`,
      );
      if (discount) {
        costCents = applyDiscountCents(costCents, discount.percentage);
        discountId = discount.discount_id;
      }
    }

    // Payment (US-008 Outstanding Ride Balance). The wallet can't go below 0
    // (CHECK constraint), so it pays what it can, in this order:
    //   1. unpaid amounts from earlier rides, oldest first ('outstanding_payment')
    //   2. this ride ('ride_charge')
    // Whatever is still unpaid stays as outstanding_amount on its own rental and is
    // collected again at the end of the next ride. It can't be moved onto this
    // rental, because the schema requires outstanding_amount <= total_cost.
    const { rows: [wallet] } = await db.query(
      'SELECT wallet_id, balance FROM wallets WHERE user_id = $1 FOR UPDATE',
      [userId],
    );
    let availableCents = wallet ? Math.round(Number(wallet.balance) * 100) : 0;
    const payments = []; // [rental_id, cents, transaction_type]

    const { rows: debts } = await db.query(
      `SELECT rental_id, outstanding_amount FROM rentals
       WHERE user_id = $1 AND rental_id <> $2 AND outstanding_amount > 0
       ORDER BY end_time, rental_id
       FOR UPDATE`,
      [userId, rentalId],
    );
    let previousPaidCents = 0;
    let previousOwedCents = 0;
    for (const debt of debts) {
      const owedCents = Math.round(Number(debt.outstanding_amount) * 100);
      const payCents = Math.min(availableCents, owedCents);
      if (payCents > 0) {
        await db.query(
          'UPDATE rentals SET outstanding_amount = outstanding_amount - $2 WHERE rental_id = $1',
          [debt.rental_id, toMoney(payCents)],
        );
        payments.push([debt.rental_id, payCents, 'outstanding_payment']);
        availableCents -= payCents;
        previousPaidCents += payCents;
      }
      previousOwedCents += owedCents - payCents;
    }

    const chargedCents = Math.min(availableCents, costCents);
    if (chargedCents > 0) payments.push([rentalId, chargedCents, 'ride_charge']);

    if (payments.length) {
      await db.query('UPDATE wallets SET balance = balance - $2 WHERE wallet_id = $1', [
        wallet.wallet_id, toMoney(previousPaidCents + chargedCents),
      ]);
      for (const [forRental, cents, type] of payments) {
        await db.query(
          `INSERT INTO wallet_transactions (wallet_id, rental_id, amount, transaction_type)
           VALUES ($1, $2, $3, $4)`,
          [wallet.wallet_id, forRental, toMoney(cents), type],
        );
      }
    }

    const { rows: [ended] } = await db.query(
      `UPDATE rentals AS r SET
         end_station_id = $2, end_time = $3, discount_id = $4,
         total_cost = $5, outstanding_amount = $6,
         distance_km = $7, co2_saved_g = $8, calories_burned = $9,
         status = 'completed'
       WHERE rental_id = $1
       RETURNING ${rentalColumns('r')}`,
      [
        rentalId, endStationId, now, discountId,
        toMoney(costCents), toMoney(costCents - chargedCents),
        distanceKm, (distanceKm * CO2_SAVED_G_PER_KM).toFixed(2), (distanceKm * KCAL_PER_KM).toFixed(2),
      ],
    );

    // Dock the bike: available again, lock shut, position = the station.
    await db.query(
      `UPDATE bikes SET status = 'available', is_locked = TRUE, station_id = $2,
         lat = $3, lng = $4, location_updated_at = $5
       WHERE bike_id = $1`,
      [rental.bike_id, endStationId, station.lat, station.lng, now],
    );

    return {
      ...ended,
      minutes,
      charged_from_wallet: chargedCents / 100,             // paid for this ride
      previous_balance_paid: previousPaidCents / 100,      // paid towards earlier rides
      still_owed_from_previous_rides: previousOwedCents / 100,
    };
  });
}

// ---------------------------------------------------------------------------
// GET /api/rentals/history: the rider's own rides, newest first, with station names.
// US-010 One-Time Rental, US-011 Start and End Destinations.
// ---------------------------------------------------------------------------
async function history(userId) {
  const { rows } = await pool.query(
    `SELECT ${rentalColumns('r')},
            ss.name AS start_station_name, es.name AS end_station_name
     FROM rentals r
     JOIN stations ss ON ss.station_id = r.start_station_id
     LEFT JOIN stations es ON es.station_id = r.end_station_id
     WHERE r.user_id = $1
     ORDER BY r.start_time DESC, r.rental_id DESC`,
    [userId],
  );
  return rows;
}

module.exports = {
  unlock,
  end,
  history,
  // exported for unit tests
  toPositiveInt,
  haversineKm,
  pathDistanceKm,
  rideMinutes,
  priceCents,
  applyDiscountCents,
};
