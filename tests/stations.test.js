const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';

const token = (role) =>
  jwt.sign({ sub: 1, role }, process.env.JWT_SECRET);

describe('station routes (no DB)', () => {
  test('list stations without token -> 401', async () => {
    const res = await request(app).get('/api/stations');
    expect(res.status).toBe(401);
  });

  test('create station without token -> 401', async () => {
    const res = await request(app).post('/api/stations');
    expect(res.status).toBe(401);
  });

  test('rider cannot create station -> 403', async () => {
    const res = await request(app)
      .post('/api/stations')
      .set('Authorization', `Bearer ${token('rider')}`)
      .send({
        name: 'Test Station',
        latitude: 30,
        longitude: 31,
        capacity: 10,
      });

    expect(res.status).toBe(403);
  });

  test('missing required fields -> 400', async () => {
    const res = await request(app)
      .post('/api/stations')
      .set('Authorization', `Bearer ${token('admin')}`)
      .send({});

    expect(res.status).toBe(400);
  });

  test('invalid latitude -> 400', async () => {
    const res = await request(app)
      .post('/api/stations')
      .set('Authorization', `Bearer ${token('admin')}`)
      .send({
        name: 'Test Station',
        latitude: 100,
        longitude: 31,
        capacity: 10,
      });

    expect(res.status).toBe(400);
  });

  test('extra fields such as status -> 400', async () => {
    const res = await request(app)
      .post('/api/stations')
      .set('Authorization', `Bearer ${token('admin')}`)
      .send({
        name: 'Test Station',
        latitude: 30,
        longitude: 31,
        capacity: 10,
        status: 'inactive',
      });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Fields not allowed', fields: ['status'] });
  });
});
