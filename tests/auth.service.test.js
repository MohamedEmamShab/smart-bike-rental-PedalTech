// Unit tests for login() in src/services/auth.service.js.
// The database pool is replaced with a Jest mock, so no PostgreSQL is needed.
jest.mock('../src/config/db', () => ({ query: jest.fn() }));

const bcrypt = require('bcrypt');
const pool = require('../src/config/db');
const { login } = require('../src/services/auth.service');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';

afterEach(() => jest.restoreAllMocks());

describe('login', () => {
  test('unknown email still runs bcrypt, so it takes as long as a wrong password', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] }); // no user with this email
    const compare = jest.spyOn(bcrypt, 'compare');

    await expect(login({ email: 'nobody@giu-uni.de', password: 'secret123' }))
      .rejects.toMatchObject({ status: 401, message: 'Invalid email or password' });
    expect(compare).toHaveBeenCalledTimes(1);
  });

  test('wrong password and unknown email give the same error', async () => {
    const hash = await bcrypt.hash('right-password', 4);
    pool.query.mockResolvedValueOnce({
      rows: [{ user_id: 1, email: 'r@giu-uni.de', full_name: 'R', role: 'rider', password_hash: hash, is_active: true, deleted_at: null }],
    });
    const wrong = login({ email: 'r@giu-uni.de', password: 'wrong-password' }).catch((e) => e);

    pool.query.mockResolvedValueOnce({ rows: [] });
    const unknown = login({ email: 'x@giu-uni.de', password: 'wrong-password' }).catch((e) => e);

    const [a, b] = await Promise.all([wrong, unknown]);
    expect(a.status).toBe(401);
    expect({ status: a.status, message: a.message }).toEqual({ status: b.status, message: b.message });
  });

  test('correct password -> token and user without password_hash', async () => {
    const hash = await bcrypt.hash('right-password', 4);
    pool.query.mockResolvedValueOnce({
      rows: [{ user_id: 1, email: 'r@giu-uni.de', full_name: 'R', role: 'rider', password_hash: hash, is_active: true, deleted_at: null }],
    });
    const result = await login({ email: 'R@giu-uni.de', password: 'right-password' });
    expect(result.token.split('.')).toHaveLength(3);
    expect(result.user).not.toHaveProperty('password_hash');
    expect(pool.query.mock.calls.at(-1)[1]).toEqual(['r@giu-uni.de']); // email lowercased
  });
});
