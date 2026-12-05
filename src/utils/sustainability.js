// Pure ride calculations: distance, environmental numbers and cost.
// No database and no req/res, so every function can be unit-tested on its own
// (tests/sustainability.test.js). rental.service.js loads the data and calls these.

const EARTH_RADIUS_KM = 6371;

// Estimates used for the ride's environmental numbers (shown in /users/me/stats).
const CO2_SAVED_G_PER_KM = 120; // about what an average petrol car emits per km; a bike ride avoids it
const KCAL_PER_KM = 30;          // rough average for casual cycling (about 15 km/h)

const round2 = (n) => Math.round(n * 100) / 100;

// Great-circle distance in km between two { lat, lng } points (Haversine formula).
function haversineKm(a, b) {
  const rad = (deg) => (deg * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

// Length of a route through several points, e.g. start station -> GPS pings -> end station.
// With no GPS pings this is simply the station-to-station distance.
function pathDistanceKm(points) {
  let km = 0;
  for (let i = 1; i < points.length; i += 1) km += haversineKm(points[i - 1], points[i]);
  return km;
}

// Grams of CO2 saved by riding km kilometres instead of driving.
const co2SavedG = (km) => round2(km * CO2_SAVED_G_PER_KM);

// Estimated kilocalories burned riding km kilometres.
const caloriesBurned = (km) => round2(km * KCAL_PER_KM);

// Every started minute counts; even a very short ride is billed as 1 minute.
function rideMinutes(startTime, endTime) {
  return Math.max(1, Math.ceil((new Date(endTime) - new Date(startTime)) / 60000));
}

// Ride Cost Calculation (US-007) with Student Discount (US-009).
// Minute m of the ride (1, 2, 3, ...) is billed at the tier where
// from_minute <= m <= to_minute (to_minute null = no upper limit).
// With the seed tiers: minutes 1-30 cost 1.00, 31-60 cost 1.50, 61+ cost 2.00.
// discountPct (e.g. 20) is taken off the total. Returns WHOLE CENTS (an integer),
// so money never goes through floating-point rounding errors.
function rideCost(minutes, tiers, discountPct = 0) {
  let cents = 0;
  for (const tier of tiers) {
    const first = Math.max(tier.from_minute, 1);
    const last = Math.min(tier.to_minute ?? minutes, minutes);
    if (last >= first) cents += (last - first + 1) * Math.round(Number(tier.price_per_minute) * 100);
  }
  return Math.round((cents * (100 - Number(discountPct))) / 100);
}

module.exports = {
  CO2_SAVED_G_PER_KM,
  KCAL_PER_KM,
  haversineKm,
  pathDistanceKm,
  co2SavedG,
  caloriesBurned,
  rideMinutes,
  rideCost,
};
