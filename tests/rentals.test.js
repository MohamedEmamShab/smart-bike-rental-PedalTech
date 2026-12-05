// Rentals: route checks that are answered before any SQL runs (Supertest, no DB).
// The cost / distance / CO2 functions are tested in sustainability.test.js.
const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const { toPositiveInt } = require('../src/services/rental.service');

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

describe('input helpers', () => {
  test('toPositiveInt accepts 5 and "5", rejects the rest', () => {
    expect(toPositiveInt(5)).toBe(5);
    expect(toPositiveInt('5')).toBe(5);
    [0, -1, 1.5, 'abc', null, undefined, 2147483648].forEach((v) => expect(toPositiveInt(v)).toBeNull());
  });
});
