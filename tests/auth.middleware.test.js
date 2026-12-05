// Specification for src/middleware/auth.js (written by Ayad with GitHub Copilot).
// These tests are expected to FAIL until auth.js is implemented; then they must all pass.
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'test-secret';
const { authenticate, authorize } = require('../src/middleware/auth');

function mockRes() {
  const res = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn(() => res);
  return res;
}

function run(middleware, req) {
  const res = mockRes();
  const next = jest.fn();
  middleware(req, res, next);
  return { res, next };
}

const sign = (payload, opts) => jwt.sign(payload, 'test-secret', opts);

describe('authenticate', () => {
  test('no Authorization header -> 401', () => {
    const { res, next } = run(authenticate, { headers: {} });
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  test('wrong scheme (Basic) -> 401', () => {
    const { res } = run(authenticate, { headers: { authorization: `Basic ${sign({ sub: 1, role: 'rider' })}` } });
    expect(res.status).toHaveBeenCalledWith(401);
  });

  test('lowercase "bearer" scheme is accepted (RFC 6750)', () => {
    const req = { headers: { authorization: `bearer ${sign({ sub: 7, role: 'rider' })}` } };
    const { next } = run(authenticate, req);
    expect(next).toHaveBeenCalled();
    expect(req.user).toEqual({ id: 7, role: 'rider' });
  });

  test('garbage token -> 401', () => {
    const { res } = run(authenticate, { headers: { authorization: 'Bearer abc' } });
    expect(res.status).toHaveBeenCalledWith(401);
  });

  test('token signed with another secret -> 401', () => {
    const forged = jwt.sign({ sub: 1, role: 'admin' }, 'attacker-secret');
    const { res } = run(authenticate, { headers: { authorization: `Bearer ${forged}` } });
    expect(res.status).toHaveBeenCalledWith(401);
  });

  test('expired token -> 401', () => {
    const expired = sign({ sub: 1, role: 'rider', exp: Math.floor(Date.now() / 1000) - 60 });
    const { res } = run(authenticate, { headers: { authorization: `Bearer ${expired}` } });
    expect(res.status).toHaveBeenCalledWith(401);
  });

  test('valid token -> next() and req.user = { id, role }', () => {
    const req = { headers: { authorization: `Bearer ${sign({ sub: 7, role: 'rider' })}` } };
    const { res, next } = run(authenticate, req);
    expect(next).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
    expect(req.user).toEqual({ id: 7, role: 'rider' });
  });
});

describe('authorize', () => {
  test('rider on an admin route -> 403', () => {
    const { res, next } = run(authorize('admin'), { user: { id: 1, role: 'rider' } });
    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  test('admin on an admin route -> next()', () => {
    const { next } = run(authorize('admin'), { user: { id: 1, role: 'admin' } });
    expect(next).toHaveBeenCalled();
  });

  test('several allowed roles', () => {
    const { next } = run(authorize('admin', 'support'), { user: { id: 1, role: 'support' } });
    expect(next).toHaveBeenCalled();
  });
});
