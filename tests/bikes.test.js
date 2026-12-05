const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';
const token = (role) => jwt.sign({ sub: 1, role }, process.env.JWT_SECRET);

describe('bike routes (no DB)', () => {
  test('GET /api/bikes without token -> 401', async () => {
    expect((await request(app).get('/api/bikes')).status).toBe(401);
  });

  test('rider on POST /api/bikes -> 403', async () => {
    const res = await request(app).post('/api/bikes')
      .set('Authorization', `Bearer ${token('rider')}`)
      .send({});
    expect(res.status).toBe(403);
  });

  test('PATCH /api/bikes/abc/status -> 400', async () => {
    const res = await request(app).patch('/api/bikes/abc/status')
      .set('Authorization', `Bearer ${token('admin')}`)
      .send({ status: 'maintenance' });
    expect(res.status).toBe(400);
  });

  test('PATCH with status rented -> 400', async () => {
    const res = await request(app).patch('/api/bikes/1/status')
      .set('Authorization', `Bearer ${token('admin')}`)
      .send({ status: 'rented' });
    expect(res.status).toBe(400);
  });

  test('PATCH with extra role field -> 400', async () => {
    const res = await request(app).patch('/api/bikes/1/status')
      .set('Authorization', `Bearer ${token('admin')}`)
      .send({ status: 'maintenance', role: 'rider' });
    expect(res.status).toBe(400);
  });

  test('bad status filter -> 400', async () => {
    const res = await request(app).get('/api/bikes?status=unknown')
      .set('Authorization', `Bearer ${token('rider')}`);
    expect(res.status).toBe(400);
  });

  test('bad station_id filter -> 400', async () => {
    const res = await request(app).get('/api/bikes?station_id=-1')
      .set('Authorization', `Bearer ${token('rider')}`);
    expect(res.status).toBe(400);
  });
});
