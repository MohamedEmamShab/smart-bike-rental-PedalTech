// Supertest checks for the lock & location routes that are answered before any SQL runs
// (device key, JWT and validation middleware), so they need no database.
const request = require('supertest');
const jwt = require('jsonwebtoken');

process.env.DEVICE_KEY = 'test-device-key';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';

const app = require('../src/app');

const riderToken = () => jwt.sign({ sub: 1, role: 'rider' }, process.env.JWT_SECRET);

describe('lock & location routes (no DB)', () => {
  test('lock-status without x-device-key -> 401', async () => {
    const res = await request(app).get('/api/bikes/1/lock-status');
    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Invalid device key');
  });

  test('lock-status with wrong key -> 401', async () => {
    const res = await request(app).get('/api/bikes/1/lock-status')
      .set('x-device-key', 'wrong-key');
    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Invalid device key');
  });

  test('POST location without x-device-key -> 401', async () => {
    const res = await request(app).post('/api/bikes/1/location').send({ lat: 30, lng: 31 });
    expect(res.status).toBe(401);
  });

  test('POST location with a bad id -> 400', async () => {
    const res = await request(app).post('/api/bikes/abc/location')
      .set('x-device-key', 'test-device-key').send({ lat: 30, lng: 31 });
    expect(res.status).toBe(400);
  });

  test('POST location with missing lng -> 400 listing it', async () => {
    const res = await request(app).post('/api/bikes/1/location')
      .set('x-device-key', 'test-device-key').send({ lat: 30 });
    expect(res.status).toBe(400);
    expect(res.body.fields).toEqual(['lng']);
  });

  test('GET location without JWT -> 401', async () => {
    const res = await request(app).get('/api/bikes/1/location');
    expect(res.status).toBe(401);
  });

  test('GET /api/bikes/abc/location with a valid JWT -> 400', async () => {
    const res = await request(app).get('/api/bikes/abc/location')
      .set('Authorization', `Bearer ${riderToken()}`);
    expect(res.status).toBe(400);
  });

  test('GET /api/users/me/stats without token -> 401', async () => {
    const res = await request(app).get('/api/users/me/stats');
    expect(res.status).toBe(401);
  });
});
