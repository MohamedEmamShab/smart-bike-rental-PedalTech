// Integration tests for the project skeleton (Supertest). None of these reach the
// database: every request is answered by middleware or the error handler first.
const request = require('supertest');
const express = require('express');
const app = require('../src/app');
const HttpError = require('../src/utils/httpError');
const { validateId, requireBody, allowOnly, isIsoDate, isEmail } = require('../src/middleware/validate');
const { errorHandler } = require('../src/middleware/errorHandler');

describe('app skeleton', () => {
  test('unknown route -> 404 JSON', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error).toMatch(/Route not found/);
  });

  test('helmet removes X-Powered-By', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  test('malformed JSON -> 400 (body parsing runs before routing)', async () => {
    const res = await request(app).post('/api/does-not-exist')
      .set('Content-Type', 'application/json').send('{"email": ');
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Malformed JSON body');
  });
});

describe('validate.js', () => {
  const mini = express();
  mini.use(express.json());
  mini.get('/things/:id', validateId(), (req, res) => res.json({ ok: true }));
  mini.post('/things', requireBody('name'), (req, res) => res.status(201).json({ ok: true }));
  mini.patch('/things', allowOnly('name'), (req, res) => res.json({ ok: true }));

  test.each([['1', 200], ['42', 200], ['0', 400], ['-3', 400], ['abc', 400], ['1.5', 400], ['99999999999', 400]])(
    'validateId(%s) -> %i', async (id, status) => {
      expect((await request(mini).get(`/things/${id}`)).status).toBe(status);
    },
  );
  test('requireBody rejects empty string', async () => {
    expect((await request(mini).post('/things').send({ name: '' })).status).toBe(400);
    expect((await request(mini).post('/things').send({ name: 'x' })).status).toBe(201);
  });
  test('allowOnly rejects extra fields like role', async () => {
    const res = await request(mini).patch('/things').send({ name: 'x', role: 'admin' });
    expect(res.status).toBe(400);
    expect(res.body.fields).toEqual(['role']);
  });
  test('isIsoDate rejects impossible dates', () => {
    expect(isIsoDate('2005-02-28')).toBe(true);
    expect(isIsoDate('2005-02-31')).toBe(false);
    expect(isIsoDate('28/02/2005')).toBe(false);
  });
  test('isEmail', () => {
    expect(isEmail('rider@giu-uni.de')).toBe(true);
    expect(isEmail('not-an-email')).toBe(false);
  });
});

describe('errorHandler', () => {
  const mini = express();
  mini.get('/http', () => { throw new HttpError(409, 'Bike is rented'); });
  mini.get('/pg-unique', () => { throw Object.assign(new Error('dup'), { code: '23505' }); });
  mini.get('/crash', () => { throw new Error('secret SQL details'); });
  mini.use(errorHandler);

  test('HttpError keeps its status and message', async () => {
    const res = await request(mini).get('/http');
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: 'Bike is rented' });
  });
  test('PostgreSQL unique violation -> 409', async () => {
    expect((await request(mini).get('/pg-unique')).status).toBe(409);
  });
  test('unexpected error -> 500 without leaking details', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const res = await request(mini).get('/crash');
    spy.mockRestore();
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: 'Something went wrong' });
  });
});
