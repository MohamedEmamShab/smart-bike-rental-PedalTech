// Owner: Ewan. Integration tests (Supertest) for the Reports and Admin endpoints.
// Every case below is answered by middleware or by input validation BEFORE any
// SQL runs, so these tests need no database.
process.env.JWT_SECRET = 'test-secret';
process.env.DEVICE_KEY = 'dev-key';
process.env.NODE_ENV = 'test';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');

const sign = (role, id = 1) => jwt.sign({ sub: id, role }, 'test-secret', { expiresIn: '1h' });
const rider = sign('rider');
const admin = sign('admin', 2);
const bearer = (token) => ({ Authorization: `Bearer ${token}` });

describe('POST /api/reports', () => {
  test('no token -> 401', () =>
    request(app).post('/api/reports').send({ bike_id: 1, description: 'flat tyre' }).expect(401));

  test('garbage token -> 401', () =>
    request(app).post('/api/reports').set(bearer('abc.def.ghi'))
      .send({ bike_id: 1, description: 'flat tyre' }).expect(401));

  test('missing fields -> 400 listing them', async () => {
    const res = await request(app).post('/api/reports').set(bearer(rider)).send({}).expect(400);
    expect(res.body.fields).toEqual(['bike_id', 'description']);
  });

  test('bike_id is not a number -> 400', async () => {
    const res = await request(app).post('/api/reports').set(bearer(rider))
      .send({ bike_id: 'abc', description: 'flat tyre' }).expect(400);
    expect(res.body.details.join(' ')).toMatch(/bike_id/);
  });

  test('blank description -> 400', async () => {
    const res = await request(app).post('/api/reports').set(bearer(rider))
      .send({ bike_id: 1, description: '   ' }).expect(400);
    expect(res.body.details.join(' ')).toMatch(/description/);
  });
});

describe('GET /api/reports', () => {
  test('no token -> 401', () => request(app).get('/api/reports').expect(401));

  test('rider token -> 403', async () => {
    const res = await request(app).get('/api/reports').set(bearer(rider)).expect(403);
    expect(res.body.error).toMatch(/forbidden/i);
  });

  test('admin with an unknown ?status= -> 400', () =>
    request(app).get('/api/reports?status=hacked').set(bearer(admin)).expect(400));

  // 'pending' is not in the schema's CHECK (reported | verified | rejected)
  test('admin with ?status=pending -> 400', () =>
    request(app).get('/api/reports?status=pending').set(bearer(admin)).expect(400));
});

describe('GET /api/admin/stats', () => {
  test('no token -> 401', () => request(app).get('/api/admin/stats').expect(401));

  test('rider token -> 403', () =>
    request(app).get('/api/admin/stats').set(bearer(rider)).expect(403));
});
