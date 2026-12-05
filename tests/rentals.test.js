// Rentals: route checks that are answered before any SQL runs (Supertest, no DB),
// plus unit tests for the pure cost / distance helpers in rental.service.js.
const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const {
  toPositiveInt, haversineKm, pathDistanceKm, rideMinutes, priceCents, applyDiscountCents,
} = require('../src/services/rental.service');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';
const token = (role) => jwt.sign({ sub: 1, role }, process.env.JWT_SECRET);

describe('rental routes (no DB)', () => {
  test('unlock without token -> 401', async () => {
    expect((await request(app).post('/api/bikes/1/unlock')).status).toBe(401);
  });

  test('admin cannot unlock a bike (riders only) -> 403', async () => {
    const res = await request(app).post('/api/bikes/1/unlock').set('Authorization', `Bearer ${token('admin')}`);
    expect(res.status).toBe(403);
  });

  test('unlock with a non-numeric bike id -> 400', async () => {
    const res = await request(app).post('/api/bikes/abc/unlock').set('Authorization', `Bearer ${token('rider')}`);
    expect(res.status).toBe(400);
  });

  test('unlock without qr_payload -> 400', async () => {
    const res = await request(app).post('/api/bikes/1/unlock')
      .set('Authorization', `Bearer ${token('rider')}`).send({});
    expect(res.status).toBe(400);
    expect(res.body.fields).toEqual(['qr_payload']);
  });

  test('end without end_station_id -> 400', async () => {
    const res = await request(app).post('/api/rentals/1/end')
      .set('Authorization', `Bearer ${token('rider')}`).send({});
    expect(res.status).toBe(400);
    expect(res.body.fields).toEqual(['end_station_id']);
  });

  test('end with a bad rental id -> 400', async () => {
    const res = await request(app).post('/api/rentals/0/end')
      .set('Authorization', `Bearer ${token('rider')}`).send({ end_station_id: 1 });
    expect(res.status).toBe(400);
  });

  test('history without token -> 401', async () => {
    expect((await request(app).get('/api/rentals/history')).status).toBe(401);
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
  ])('%i minutes -> %i cents', (minutes, cents) => {
    expect(priceCents(minutes, tiers)).toBe(cents);
  });

  test('20% student discount, rounded to the cent', () => {
    expect(applyDiscountCents(3000, '20.00')).toBe(2400);
    expect(applyDiscountCents(101, 20)).toBe(81); // 80.8 -> 81
  });

  test('every started minute counts, minimum 1', () => {
    const start = new Date('2026-12-05T10:00:00Z');
    expect(rideMinutes(start, new Date('2026-12-05T10:00:05Z'))).toBe(1);
    expect(rideMinutes(start, new Date('2026-12-05T10:30:00Z'))).toBe(30);
    expect(rideMinutes(start, new Date('2026-12-05T10:30:01Z'))).toBe(31);
  });
});

describe('distance', () => {
  const mainGate = { lat: 30.0144, lng: 31.7415 };
  const library = { lat: 30.0139, lng: 31.7421 };

  test('same point -> 0 km', () => {
    expect(haversineKm(mainGate, mainGate)).toBe(0);
  });

  test('GIU Main Gate -> GIU Library is about 80 m', () => {
    expect(haversineKm(mainGate, library)).toBeCloseTo(0.08, 2);
  });

  test('a path is the sum of its legs', () => {
    expect(pathDistanceKm([mainGate, library, mainGate])).toBeCloseTo(2 * haversineKm(mainGate, library), 10);
  });

  test('toPositiveInt accepts 5 and "5", rejects the rest', () => {
    expect(toPositiveInt(5)).toBe(5);
    expect(toPositiveInt('5')).toBe(5);
    [0, -1, 1.5, 'abc', null, undefined, 2147483648].forEach((v) => expect(toPositiveInt(v)).toBeNull());
  });
});
