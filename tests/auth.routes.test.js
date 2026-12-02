// Supertest checks for the auth routes that are answered before any SQL runs
// (validation middleware), so they need no database.
const request = require('supertest');
const app = require('../src/app');

describe('auth routes (no DB)', () => {
  test('register with missing fields -> 400 listing them', async () => {
    const res = await request(app).post('/api/auth/register').send({ email: 'a@b.co' });
    expect(res.status).toBe(400);
    expect(res.body.fields).toEqual(['password', 'full_name', 'date_of_birth']);
  });

  test('login with no body -> 400', async () => {
    const res = await request(app).post('/api/auth/login');
    expect(res.status).toBe(400);
  });

  test('GET /users/me without a token -> 401', async () => {
    const res = await request(app).get('/api/users/me');
    expect(res.status).toBe(401);
  });

  test('PATCH /users/me trying to change role -> 400 (after auth)', async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';
    const token = require('jsonwebtoken').sign({ sub: 1, role: 'rider' }, process.env.JWT_SECRET);
    const res = await request(app).patch('/api/users/me')
      .set('Authorization', `Bearer ${token}`).send({ role: 'admin' });
    expect(res.status).toBe(400);
    expect(res.body.fields).toEqual(['role']);
  });
});
