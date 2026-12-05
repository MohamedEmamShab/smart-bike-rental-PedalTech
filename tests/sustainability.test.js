// White-box unit tests for src/utils/sustainability.js: every branch of the pure
// distance / CO2 / calories / cost functions. No database needed.
const {
  haversineKm, pathDistanceKm, co2SavedG, caloriesBurned, rideMinutes, rideCost,
} = require('../src/utils/sustainability');

// Coordinates from the seed data
const mainGate = { lat: 30.0144, lng: 31.7415 };
const library = { lat: 30.0139, lng: 31.7421 };

describe('distance', () => {
  test('same point -> 0 km', () => {
    expect(haversineKm(mainGate, mainGate)).toBe(0);
  });

  test('GIU Main Gate -> GIU Library is about 80 m', () => {
    expect(haversineKm(mainGate, library)).toBeCloseTo(0.08, 2);
  });

  test('no GPS pings -> station-to-station distance', () => {
    expect(pathDistanceKm([mainGate, library])).toBe(haversineKm(mainGate, library));
  });

  test('a route is the sum of its legs', () => {
    expect(pathDistanceKm([mainGate, library, mainGate])).toBeCloseTo(2 * haversineKm(mainGate, library), 10);
  });

  test('fewer than 2 points -> 0 km', () => {
    expect(pathDistanceKm([mainGate])).toBe(0);
    expect(pathDistanceKm([])).toBe(0);
  });
});

describe('CO2 and calories', () => {
  test('0 km -> 0', () => {
    expect(co2SavedG(0)).toBe(0);
    expect(caloriesBurned(0)).toBe(0);
  });

  test('1 km -> 120 g CO2 and 30 kcal', () => {
    expect(co2SavedG(1)).toBe(120);
    expect(caloriesBurned(1)).toBe(30);
  });

  test('rounded to 2 decimals (fits NUMERIC(10,2))', () => {
    expect(co2SavedG(2.047)).toBe(245.64);
    expect(caloriesBurned(2.047)).toBe(61.41);
  });
});

describe('ride minutes', () => {
  const start = new Date('2026-12-05T10:00:00Z');

  test('every started minute counts, minimum 1', () => {
    expect(rideMinutes(start, start)).toBe(1);
    expect(rideMinutes(start, new Date('2026-12-05T10:00:05Z'))).toBe(1);
    expect(rideMinutes(start, new Date('2026-12-05T10:30:00Z'))).toBe(30);
    expect(rideMinutes(start, new Date('2026-12-05T10:30:01Z'))).toBe(31);
  });
});

describe('ride cost (pricing tiers from the seed data)', () => {
  const tiers = [
    { from_minute: 0, to_minute: 30, price_per_minute: '1.00' },
    { from_minute: 31, to_minute: 60, price_per_minute: '1.50' },
    { from_minute: 61, to_minute: null, price_per_minute: '2.00' },
  ];

  test.each([
    [1, 100],     // 1 min x 1.00
    [30, 3000],   // last minute of tier 1
    [31, 3150],   // first minute of tier 2
    [60, 7500],   // 30 + 30 x 1.50
    [61, 7700],   // first minute of the open-ended tier
    [90, 13500],  // 30 + 45 + 30 x 2.00
  ])('%i minutes, no discount -> %i cents', (minutes, cents) => {
    expect(rideCost(minutes, tiers)).toBe(cents);
  });

  test('20% student discount', () => {
    expect(rideCost(30, tiers, 20)).toBe(2400);
    expect(rideCost(1, tiers, '20.00')).toBe(80); // pg returns NUMERIC as a string
  });

  test('discount rounds to the nearest cent', () => {
    const odd = [{ from_minute: 0, to_minute: null, price_per_minute: '1.01' }];
    expect(rideCost(1, odd, 20)).toBe(81); // 80.8 -> 81
  });

  test('no tiers -> 0', () => {
    expect(rideCost(10, [])).toBe(0);
  });
});
