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
          { station_id: 2, name: 'Riverside', status: 'inactive', available_bikes: 1, capacity: 6 },
        ]];
      }
      return [200, []];
    });

    renderApp('/stations');
    expect(await screen.findByText('3 bikes free')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Central/ })).toBeTruthy();
    const closedStation = screen.getByText('Closed').closest('article');
    expect(closedStation.textContent).toBe('RiversideClosed');
    expect(closedStation.querySelector('a')).toBeNull();
    expect(closedStation.querySelector('[role="img"]')).toBeNull();
    expect(screen.queryByText('1 of 6 bikes available')).toBeNull();
    expect(screen.getByRole('img', { name: '3 of 8 bikes available' })).toBeTruthy();

    await userEvent.type(screen.getByRole('searchbox', { name: 'Search stations' }), 'centr');
    expect(screen.queryByText('Riverside')).toBeNull();
    const station = screen.getByRole('link', { name: /Central/ });
    expect(station.getAttribute('href')).toBe('/bikes?station_id=1');

    await userEvent.click(station);
    await screen.findByText('No bikes at this station yet.');
    await screen.findByRole('heading', { name: 'Bikes at Central' });
    await waitFor(() => expect(requests.find((request) => request.url === '/bikes').params)
      .toEqual({ station_id: '1' }));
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
    const requests = mockApi((config) => {
      if (config.url === '/stations') {
        return [200, [{ station_id: 2, name: 'Central', status: 'active' }]];
      }
      return [200, [
        { bike_id: 3, station_id: 2, status: 'available', is_locked: true },
        { bike_id: 4, station_id: 2, status: 'maintenance', is_locked: true },
      ]];
    });

    renderApp('/bikes?station_id=2');
    expect(await screen.findByText('Bike 3')).toBeTruthy();
    expect(await screen.findByRole('heading', { name: 'Bikes at Central' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Unlock' }).getAttribute('href')).toBe('/unlock/3');
    expect(screen.getByText('maintenance')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Unlock', exact: false })).toBeTruthy();
    const bikeRequest = requests.find((request) => request.url === '/bikes');
    await waitFor(() => expect(bikeRequest.params).toEqual({ station_id: '2' }));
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
    mockApi((config) => {
      if (config.url === '/stations') {
        return [200, [{ station_id: 'bad', name: 'Central', status: 'active' }]];
      }
      attempt += 1;
      return attempt === 1 ? [400, { error: 'Invalid station_id' }] : [200, []];
    });

    renderApp('/bikes?station_id=bad');
    expect(await screen.findByRole('alert')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('No bikes at this station yet.')).toBeTruthy();
  });

  test('retries the optional station name lookup without duplicating or retaining its error', async () => {
    const attempts = { '/bikes': 0, '/stations': 0 };
    mockApi((config) => {
      attempts[config.url] += 1;
      if (attempts[config.url] === 1) return [503, { error: 'Service unavailable' }];
      if (config.url === '/stations') {
        return [200, [{ station_id: 1, name: 'Central', status: 'active' }]];
      }
      return [200, []];
    });

    renderApp('/bikes?station_id=1');
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getAllByRole('alert')).toHaveLength(1);

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { name: 'Bikes at Central' })).toBeTruthy();
    expect(await screen.findByText('No bikes at this station yet.')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(attempts).toEqual({ '/bikes': 2, '/stations': 2 });
  });
});
