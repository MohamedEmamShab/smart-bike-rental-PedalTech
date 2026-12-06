// Input edge cases that are rejected before any database call (no DB needed).
const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';
const token = jwt.sign({ sub: 1, role: 'rider' }, process.env.JWT_SECRET);

describe('request hardening', () => {
  test('id bigger than an INT column -> 400 Invalid id (not a DB error)', async () => {
    const res = await request(app).get('/api/bikes/2147483648/location')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Invalid id');
  });

  test('largest INT id passes validateId', async () => {
    // With an empty body the request gets past validateId and stops at requireBody.
    const admin = jwt.sign({ sub: 1, role: 'admin' }, process.env.JWT_SECRET);
    const res = await request(app).patch('/api/bikes/2147483647/status')
      .set('Authorization', `Bearer ${admin}`)
      .send({});
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Missing fields');
  });

  test('JSON array body -> 400', async () => {
    const res = await request(app).post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('[{"email":"a@b.cd","password":"secret123"}]');
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('JSON body must be an object');
  });

  test('body over 100 kb -> 413 with a clear message', async () => {
    const res = await request(app).post('/api/auth/login')
      .send({ email: 'a@b.cd', password: 'x'.repeat(200 * 1024) });
    expect(res.status).toBe(413);
    expect(res.body.error).toBe('Request body is too large (max 100 kb)');
  });
});

describe('string lengths count characters like PostgreSQL', () => {
  const { isNonEmptyString } = require('../src/middleware/validate');

  test('an emoji counts as one character', () => {
    expect('😀'.length).toBe(2); // why plain .length is wrong
    expect(isNonEmptyString('😀'.repeat(100), 100)).toBe(true);
    expect(isNonEmptyString('😀'.repeat(101), 100)).toBe(false);
  });

  test('blank and non-strings are still rejected', () => {
    expect(isNonEmptyString('   ', 10)).toBe(false);
    expect(isNonEmptyString(5, 10)).toBe(false);
    expect(isNonEmptyString('  ok  ', 2)).toBe(true); // trimmed before counting
  });
});

describe('unique-constraint conflicts name what is taken', () => {
  const express = require('express');
  const { errorHandler } = require('../src/middleware/errorHandler');
  const pgUnique = (constraint) => Object.assign(new Error('duplicate key'), { code: '23505', constraint });
  const mini = express();
  mini.get('/station', () => { throw pgUnique('stations_name_key'); });
  mini.get('/lock', () => { throw pgUnique('bikes_lock_device_id_key'); });
  mini.get('/other', () => { throw pgUnique('some_other_key'); });
  mini.use(errorHandler);

  test.each([
    ['/station', 'A station with this name already exists'],
    ['/lock', 'This lock_device_id is already used by another bike'],
    ['/other', 'Resource already exists'],
  ])('%s -> 409 %s', async (path, message) => {
    const res = await request(mini).get(path);
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: message });
  });
});
