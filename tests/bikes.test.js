const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const pool = require('../src/config/db');
const bikeService = require('../src/services/bike.service');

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

  test('rider cannot add unrecognized fields on POST /api/bikes -> 400', async () => {
    const res = await request(app).post('/api/bikes')
      .set('Authorization', `Bearer ${token('admin')}`)
      .send({ unexpected: true });
    expect(res.status).toBe(400);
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

describe('bike status updates', () => {
  afterEach(() => jest.restoreAllMocks());

  test('a bike rented concurrently is not updated', async () => {
    const query = jest.spyOn(pool, 'query')
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ status: 'rented' }] });

    await expect(bikeService.setStatus(1, 'maintenance'))
      .rejects.toMatchObject({ status: 409 });

    expect(query).toHaveBeenCalledTimes(2);
    expect(query.mock.calls[0][0]).toContain("AND status <> 'rented'");
    expect(query.mock.calls[1][0]).toBe('SELECT status FROM bikes WHERE bike_id = $1');
  });

  test('a missing bike returns 404 after a conditional update finds no row', async () => {
    const query = jest.spyOn(pool, 'query')
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });

    await expect(bikeService.setStatus(1, 'maintenance'))
      .rejects.toMatchObject({ status: 404 });

    expect(query).toHaveBeenCalledTimes(2);
  });

  test('a bike with no station cannot be made available -> 409', async () => {
    const query = jest.spyOn(pool, 'query')
      .mockResolvedValueOnce({ rows: [] }) // UPDATE skipped: station_id IS NULL
      .mockResolvedValueOnce({ rows: [{ status: 'maintenance' }] });

    await expect(bikeService.setStatus(1, 'available'))
      .rejects.toMatchObject({ status: 409, message: expect.stringMatching(/not docked/) });

    expect(query.mock.calls[0][0]).toContain('station_id IS NOT NULL');
  });
});
