import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { setToken } from '../src/api/client.js';
import { makeToken, mockApi, renderApp } from './helpers.jsx';

const completed = {
  rental_id: 7,
  bike_id: 3,
  status: 'completed',
  start_station_name: 'GIU Library',
  end_station_name: 'GIU Main Gate',
  start_time: '2026-12-18T10:00:00.000Z',
  end_time: '2026-12-18T10:05:00.000Z',
  total_cost: 5,
  outstanding_amount: 0,
  distance_km: 1.234,
  co2_saved_g: 148.1,
  calories_burned: 37,
};

// What the API sends for a ride that has not ended yet.
const inProgress = {
  ...completed,
  rental_id: 8,
  status: 'active',
  end_station_name: null,
  end_time: null,
  total_cost: null,
  distance_km: null,
  co2_saved_g: null,
  calories_burned: null,
};

beforeEach(() => {
  localStorage.clear();
  setToken(makeToken());
});

afterEach(() => {
  localStorage.clear();
});

const card = async (id) => (await screen.findByRole('heading', { name: `Ride #${id}` })).closest('article');

describe('history', () => {
  test('shows a paid ride with its cost in EGP and no amount left to pay', async () => {
    mockApi(() => [200, [completed]]);
    renderApp('/history');

    const ride = await card(7);
    expect(ride.textContent).toContain('GIU Library');
    expect(ride.textContent).toContain('GIU Main Gate');
    expect(ride.textContent).toContain('EGP 5.00');
    expect(ride.textContent).toContain('1.23 km');
    expect(ride.textContent).toContain('148 g');
    expect(ride.textContent).not.toContain('Still to pay');
    expect(within(ride).queryByRole('link')).toBeNull();
  });

  test('shows what is still to pay', async () => {
    mockApi(() => [200, [{ ...completed, outstanding_amount: 2.5 }]]);
    renderApp('/history');

    expect((await card(7)).textContent).toContain('Still to pay: EGP 2.50');
  });

  test('links a ride in progress to the ride page and leaves out the missing values', async () => {
    mockApi(() => [200, [inProgress, completed]]);
    renderApp('/history');

    const ride = await card(8);
    expect(ride.textContent).toContain('In progress');
    expect(within(ride).getByRole('link', { name: 'Go to your ride' }).getAttribute('href')).toBe('/ride');
    expect(ride.textContent).not.toMatch(/null|EGP|km|Invalid/);
  });

  test('shows an empty state after retrying a failed request', async () => {
    let attempt = 0;
    mockApi(() => {
      attempt += 1;
      return attempt === 1 ? [503, { error: 'Service unavailable' }] : [200, []];
    });
    renderApp('/history');

    expect((await screen.findByRole('alert')).textContent).toBe('Service unavailable');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('You have no rides yet.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Find a bike' }).getAttribute('href')).toBe('/stations');
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
