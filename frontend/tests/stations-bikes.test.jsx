import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { setToken } from '../src/api/client.js';
import { makeToken, mockApi, renderApp } from './helpers.jsx';

beforeEach(() => {
  localStorage.clear();
  setToken(makeToken());
});

afterEach(() => {
  localStorage.clear();
});

describe('stations', () => {
  test('loads stations, filters by name, and opens the selected station bikes', async () => {
    const requests = mockApi((config) => {
      if (config.url === '/stations') {
        return [200, [
          { station_id: 1, name: 'Central', status: 'active', available_bikes: 3, capacity: 8 },
          { station_id: 2, name: 'Riverside', status: 'inactive', available_bikes: 0, capacity: 6 },
        ]];
      }
      return [200, []];
    });

    renderApp('/stations');
    expect(await screen.findByText('3 bikes free')).toBeTruthy();
    expect(screen.getByText('Closed')).toBeTruthy();
    expect(screen.getByRole('img', { name: '3 of 8 bikes available' })).toBeTruthy();

    await userEvent.type(screen.getByRole('searchbox', { name: 'Search stations' }), 'river');
    expect(screen.queryByText('Central')).toBeNull();
    const station = screen.getByRole('link', { name: /Riverside/ });
    expect(station.getAttribute('href')).toBe('/bikes?station_id=2');

    await userEvent.click(station);
    await screen.findByText('No bikes at this station yet.');
    await waitFor(() => expect(requests[1].params).toEqual({ station_id: '2' }));
  });

  test('shows an empty state and retries a failed request', async () => {
    let attempt = 0;
    mockApi(() => {
      attempt += 1;
      return attempt === 1 ? [503, { error: 'Service unavailable' }] : [200, []];
    });

    renderApp('/stations');
    expect(await screen.findByRole('alert')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('No stations are available yet.')).toBeTruthy();
  });
});

describe('bikes', () => {
  test('filters by station and only offers unlock for available bikes', async () => {
    const requests = mockApi(() => [200, [
      { bike_id: 3, station_id: 2, status: 'available', is_locked: true },
      { bike_id: 4, station_id: 2, status: 'maintenance', is_locked: true },
    ]]);

    renderApp('/bikes?station_id=2');
    expect(await screen.findByText('Bike 3')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Unlock' }).getAttribute('href')).toBe('/unlock/3');
    expect(screen.getByText('maintenance')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Unlock', exact: false })).toBeTruthy();
    await waitFor(() => expect(requests[0].params).toEqual({ station_id: '2' }));
    expect(requests[0].url).toBe('/bikes');
  });

  test('loads all bikes without a station filter and shows the empty state', async () => {
    const requests = mockApi(() => [200, []]);
    renderApp('/bikes');
    expect(await screen.findByText('No bikes are available yet.')).toBeTruthy();
    expect(requests[0].url).toBe('/bikes');
    expect(requests[0].params).toBeUndefined();
  });

  test('shows API errors and can retry', async () => {
    let attempt = 0;
    mockApi(() => {
      attempt += 1;
      return attempt === 1 ? [400, { error: 'Invalid station_id' }] : [200, []];
    });

    renderApp('/bikes?station_id=bad');
    expect(await screen.findByRole('alert')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('No bikes at this station yet.')).toBeTruthy();
  });
});
