import { beforeEach, describe, expect, test, vi } from 'vitest';
import { AxiosError } from 'axios';
import api, { SESSION_ENDED, errorMessage, getToken, setToken } from '../src/api/client.js';
import { mockApi } from './helpers.jsx';

beforeEach(() => localStorage.clear());

describe('api client', () => {
  test('uses the address from .env and attaches the token', async () => {
    const requests = mockApi(() => [200, []]);
    setToken('abc');
    await api.get('/stations');
    expect(requests[0].baseURL).toBe('http://api.test/api');
    expect(requests[0].headers.Authorization).toBe('Bearer abc');
  });

  test('sends no Authorization header when logged out', async () => {
    const requests = mockApi(() => [200, {}]);
    await api.post('/auth/login', {});
    expect(requests[0].headers.Authorization).toBeUndefined();
  });

  test('401 clears the token and announces the end of the session', async () => {
    const ended = vi.fn();
    window.addEventListener(SESSION_ENDED, ended, { once: true });
    mockApi(() => [401, { error: 'Invalid or expired token' }]);
    setToken('abc');
    await expect(api.get('/users/me')).rejects.toThrow();
    expect(getToken()).toBeNull();
    expect(ended).toHaveBeenCalledOnce();
  });

  test('a late 401 for an old token keeps the new session', async () => {
    mockApi(() => {
      setToken('new'); // the user logs in again while the old request is still on its way
      return [401, { error: 'Invalid or expired token' }];
    });
    setToken('old');
    await expect(api.get('/users/me')).rejects.toThrow();
    expect(getToken()).toBe('new');
  });

  test('403 and 409 do not log the user out', async () => {
    setToken('abc');
    for (const status of [403, 409]) {
      mockApi(() => [status, { error: 'no' }]);
      await expect(api.get('/x')).rejects.toThrow();
    }
    expect(getToken()).toBe('abc');
  });
});

describe('errorMessage', () => {
  const withBody = (status, data) => new AxiosError('x', 'X', {}, null, { status, data });

  test.each([
    ['the API message', withBody(409, { error: 'Station is full' }), 'Station is full'],
    ['every detail', withBody(400, { error: 'Invalid', details: ['a is bad', 'b is bad'] }), 'a is bad. b is bad'],
    ['an answer that is not ours', withBody(502, '<html>'), 'Something went wrong. Please try again.'],
    ['a normal JavaScript error', new Error('plain'), 'plain'],
  ])('shows %s', (_name, error, expected) => expect(errorMessage(error)).toBe(expected));

  test('tells offline apart from a server that is not answering', () => {
    const noAnswer = new AxiosError('Network Error', 'ERR_NETWORK', {});
    const onLine = vi.spyOn(navigator, 'onLine', 'get');
    onLine.mockReturnValue(true);
    expect(errorMessage(noAnswer)).toMatch(/server is not answering/);
    onLine.mockReturnValue(false);
    expect(errorMessage(noAnswer)).toMatch(/You are offline/);
    onLine.mockRestore();
  });
});
