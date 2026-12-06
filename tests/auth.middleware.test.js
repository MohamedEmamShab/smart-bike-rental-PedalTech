// Specification for src/middleware/auth.js (written by Ayad with GitHub Copilot).
// These tests are expected to FAIL until auth.js is implemented; then they must all pass.
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'test-secret';
const { authenticate, authorize } = require('../src/middleware/auth');
// Mocked in tests/helpers/active-user.mock.js: answers "active, same role" unless a test changes it.
const { isActiveWithRole } = require('../src/services/user.service');

function mockRes() {
  const res = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn(() => res);
  return res;
}

// authenticate is async (it checks the account in the database), so wait for it.
async function run(middleware, req) {
  const res = mockRes();
  const next = jest.fn();
  await middleware(req, res, next);
  return { res, next };
}

const sign = (payload, opts) => jwt.sign(payload, 'test-secret', opts);

describe('authenticate', () => {
  test('no Authorization header -> 401', async () => {
    const { res, next } = await run(authenticate, { headers: {} });
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  test('wrong scheme (Basic) -> 401', async () => {
    const { res } = await run(authenticate, { headers: { authorization: `Basic ${sign({ sub: 1, role: 'rider' })}` } });
    expect(res.status).toHaveBeenCalledWith(401);
  });

  test('lowercase "bearer" scheme is accepted (RFC 6750)', async () => {
    const req = { headers: { authorization: `bearer ${sign({ sub: 7, role: 'rider' })}` } };
    const { next } = await run(authenticate, req);
    expect(next).toHaveBeenCalled();
    expect(req.user).toEqual({ id: 7, role: 'rider' });
  });

  test('garbage token -> 401', async () => {
    const { res } = await run(authenticate, { headers: { authorization: 'Bearer abc' } });
    expect(res.status).toHaveBeenCalledWith(401);
  });

  test('token signed with another secret -> 401', async () => {
    const forged = jwt.sign({ sub: 1, role: 'admin' }, 'attacker-secret');
    const { res } = await run(authenticate, { headers: { authorization: `Bearer ${forged}` } });
    expect(res.status).toHaveBeenCalledWith(401);
  });

  test('expired token -> 401', async () => {
    const expired = sign({ sub: 1, role: 'rider', exp: Math.floor(Date.now() / 1000) - 60 });
    const { res } = await run(authenticate, { headers: { authorization: `Bearer ${expired}` } });
    expect(res.status).toHaveBeenCalledWith(401);
  });

  test('valid token -> next() and req.user = { id, role }', async () => {
    const req = { headers: { authorization: `Bearer ${sign({ sub: 7, role: 'rider' })}` } };
    const { res, next } = await run(authenticate, req);
    expect(next).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
    expect(req.user).toEqual({ id: 7, role: 'rider' });
    expect(isActiveWithRole).toHaveBeenCalledWith(7, 'rider');
  });

  test('account deactivated, deleted or role changed since login -> 401', async () => {
    isActiveWithRole.mockResolvedValueOnce(false);
    const req = { headers: { authorization: `Bearer ${sign({ sub: 7, role: 'admin' })}` } };
    const { res, next } = await run(authenticate, req);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ error: 'Account changed or disabled, please log in again' });
    expect(next).not.toHaveBeenCalled();
    expect(req.user).toBeUndefined();
  });

  test('an invalid token never reaches the database check', async () => {
    isActiveWithRole.mockClear();
    await run(authenticate, { headers: { authorization: 'Bearer abc' } });
    expect(isActiveWithRole).not.toHaveBeenCalled();
  });

  test('a database error is passed on (-> 500), not turned into a 401', async () => {
    isActiveWithRole.mockRejectedValueOnce(new Error('connection lost'));
    const req = { headers: { authorization: `Bearer ${sign({ sub: 7, role: 'rider' })}` } };
    await expect(run(authenticate, req)).rejects.toThrow('connection lost');
  });
});

describe('authorize', () => {
  test('rider on an admin route -> 403', async () => {
    const { res, next } = await run(authorize('admin'), { user: { id: 1, role: 'rider' } });
    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  test('admin on an admin route -> next()', async () => {
    const { next } = await run(authorize('admin'), { user: { id: 1, role: 'admin' } });
    expect(next).toHaveBeenCalled();
  });

  test('several allowed roles', async () => {
    const { next } = await run(authorize('admin', 'support'), { user: { id: 1, role: 'support' } });
    expect(next).toHaveBeenCalled();
  });
});
