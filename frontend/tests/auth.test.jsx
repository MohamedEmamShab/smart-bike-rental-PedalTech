import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import api, { getToken, setToken } from '../src/api/client.js';
import { makeToken, mockApi, renderApp } from './helpers.jsx';

const heading = (name) => screen.findByRole('heading', { level: 1, name });

beforeEach(() => {
  localStorage.clear();
  mockApi(() => [200, []]);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('route protection', () => {
  test.each(['/', '/stations', '/unlock/3', '/admin/stats', '/no-such-page'])(
    'logged out: %s goes to login',
    async (path) => {
      renderApp(path);
      await heading('Sign in');
    },
  );

  test('expired token goes to login', async () => {
    setToken(makeToken({ expiresIn: -10 }));
    renderApp('/stations');
    await heading('Sign in');
  });

  test('a saved value that is not a JWT goes to login', async () => {
    setToken('garbage');
    renderApp('/stations');
    await heading('Sign in');
  });

  test.each(['/admin', '/admin/stats', '/admin/stations', '/admin/bikes', '/admin/reports'])(
    'rider opening %s goes to stations',
    async (path) => {
      setToken(makeToken());
      renderApp(path);
      await heading('Stations');
      expect(screen.getByRole('link', { name: 'Profile' })).toBeTruthy(); // the rider menu
    },
  );

  test('admin can open admin pages and sees the admin menu', async () => {
    setToken(makeToken({ role: 'admin' }));
    renderApp('/admin');
    await heading('Statistics');
    expect(screen.getByRole('link', { name: 'Reports' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Profile' })).toBeNull();
  });

  test('logged-in user opening /login or /register goes to their home', async () => {
    setToken(makeToken());
    const { unmount } = renderApp('/login');
    await heading('Stations');
    unmount();
    renderApp('/register');
    await heading('Stations');
  });

  test.each(['/', '/no-such-page', '/login', '/register'])(
    'logged-in admin opening %s goes to statistics',
    async (path) => {
      setToken(makeToken({ role: 'admin' }));
      renderApp(path);
      await heading('Statistics');
    },
  );

  test.each(['/', '/no-such-page'])('logged-in rider opening %s goes to stations', async (path) => {
    setToken(makeToken());
    renderApp(path);
    await heading('Stations');
  });
});

describe('login', () => {
  const signIn = async () => {
    await userEvent.type(await screen.findByLabelText('Email'), 'rider@giu-uni.de');
    await userEvent.type(screen.getByLabelText('Password'), 'secret123');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  };

  test('stores the token and returns to the page that was asked for', async () => {
    const token = makeToken();
    const requests = mockApi((config) => [200, config.url === '/auth/login' ? { token } : []]);
    renderApp('/history');
    await signIn();
    await heading('History');
    expect(getToken()).toBe(token);
    expect(JSON.parse(requests[0].data)).toEqual({ email: 'rider@giu-uni.de', password: 'secret123' });
  });

  test('admin lands on the statistics page', async () => {
    mockApi(() => [200, { token: makeToken({ role: 'admin' }) }]);
    renderApp('/');
    await signIn();
    await heading('Statistics');
  });

  test('wrong password shows the API message and stays on the page', async () => {
    mockApi(() => [401, { error: 'Invalid email or password' }]);
    renderApp('/login');
    await signIn();
    expect((await screen.findByRole('alert')).textContent).toBe('Invalid email or password');
    expect(screen.getByRole('button', { name: 'Sign in' }).disabled).toBe(false);
  });

  test('a device clock that is far ahead gets a clear message', async () => {
    mockApi(() => [200, { token: makeToken({ expiresIn: -10 }) }]);
    renderApp('/login');
    await signIn();
    expect((await screen.findByRole('alert')).textContent).toMatch(/date and time/);
    expect(getToken()).toBeNull();
  });
});

describe('end of the session', () => {
  test('log out clears the token and only the saved API data', async () => {
    const deleted = [];
    vi.stubGlobal('caches', {
      keys: async () => ['api-stations', 'workbox-precache-v2'],
      delete: async (name) => deleted.push(name),
    });
    setToken(makeToken());
    renderApp('/stations');
    await userEvent.click(await screen.findByRole('button', { name: 'Log out' }));
    await heading('Sign in');
    expect(getToken()).toBeNull();
    await waitFor(() => expect(deleted).toEqual(['api-stations']));
    expect(screen.queryByRole('status')).toBeNull();
  });

  test('a 401 from the API goes to login and says why', async () => {
    mockApi(() => [401, { error: 'Account changed or disabled, please log in again' }]);
    setToken(makeToken());
    renderApp('/profile');
    await heading('Profile');
    await act(() => api.get('/users/me').catch(() => {}));
    await heading('Sign in');
    expect(screen.getByRole('status').textContent).toMatch(/session has ended/);
  });

  test('the token expiring while the app is open goes to login', async () => {
    vi.useFakeTimers();
    setToken(makeToken({ expiresIn: 60 }));
    renderApp('/stations');
    act(() => vi.advanceTimersByTime(58_000));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Stations');
    act(() => vi.advanceTimersByTime(3_000));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Sign in');
  });

  test('a token that lasts longer than the longest browser timer still expires on time', () => {
    const DAY = 24 * 60 * 60; // a browser timer lasts 24.8 days at most
    vi.useFakeTimers();
    setToken(makeToken({ expiresIn: 60 * DAY }));
    renderApp('/stations');
    act(() => vi.advanceTimersByTime((60 * DAY - 2) * 1000));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Stations');
    act(() => vi.advanceTimersByTime(3_000));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Sign in');
  });
});

describe('register', () => {
  const fill = async () => {
    await userEvent.type(await screen.findByLabelText('Full name'), 'Test Rider');
    await userEvent.type(screen.getByLabelText('Email'), 'new@giu-uni.de');
    await userEvent.type(screen.getByLabelText('Date of birth'), '2003-04-05');
    await userEvent.type(screen.getByLabelText('Password'), 'secret123');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
  };

  test('creates the account and continues to login with the email filled in', async () => {
    const requests = mockApi(() => [201, {}]);
    renderApp('/register');
    await fill();
    await heading('Sign in');
    expect(screen.getByRole('status').textContent).toMatch(/Account created/);
    expect(screen.getByLabelText('Email').value).toBe('new@giu-uni.de');
    expect(JSON.parse(requests[0].data)).toEqual({ // an empty phone is not sent
      full_name: 'Test Rider', email: 'new@giu-uni.de', date_of_birth: '2003-04-05', password: 'secret123',
    });
  });

  test('shows the API message and keeps what was typed', async () => {
    mockApi(() => [409, { error: 'Email is already registered' }]);
    renderApp('/register');
    await fill();
    expect((await screen.findByRole('alert')).textContent).toBe('Email is already registered');
    expect(screen.getByLabelText('Full name').value).toBe('Test Rider');
  });
});
