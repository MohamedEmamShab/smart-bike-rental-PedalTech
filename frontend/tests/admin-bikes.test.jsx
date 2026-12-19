import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { setToken } from '../src/api/client.js';
import { makeToken, mockApi, renderApp } from './helpers.jsx';

const STATIONS = [
  { station_id: 1, name: 'Central', status: 'active', docked_bikes: 2, capacity: 8 },
  { station_id: 2, name: 'Library', status: 'active', docked_bikes: 6, capacity: 6 },
  { station_id: 3, name: 'Old gate', status: 'inactive', docked_bikes: 0, capacity: 4 },
];

const BIKES = [
  { bike_id: 1, station_id: 1, status: 'available', is_locked: true },
  { bike_id: 2, station_id: null, status: 'rented', is_locked: false },
  { bike_id: 3, station_id: 1, status: 'maintenance', is_locked: true },
];

beforeEach(() => {
  localStorage.clear();
  setToken(makeToken({ role: 'admin' }));
});

afterEach(() => {
  localStorage.clear();
});

describe('admin bikes', () => {
  test('lists bikes with station names and filters by status', async () => {
    const requests = mockApi((config) => {
      if (config.url === '/stations') return [200, STATIONS];
      if (config.params?.status === 'maintenance') return [200, [BIKES[2]]];
      return [200, BIKES];
    });

    renderApp('/admin/bikes');
    expect(await screen.findByRole('heading', { name: 'Bike 1' })).toBeTruthy();
    expect((await screen.findAllByText('Central')).length).toBe(2);
    expect(screen.getByText('On a ride: its status can\'t be changed now.')).toBeTruthy();

    // Only open stations are offered, and a full one can't be chosen
    const station = screen.getByRole('combobox', { name: 'Station' });
    expect(station.textContent).not.toContain('Old gate');
    expect(screen.getByRole('option', { name: /Library/ }).disabled).toBe(true);

    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Filter by status' }), 'maintenance');
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Bike 1' })).toBeNull());
    expect(screen.getByRole('heading', { name: 'Bike 3' })).toBeTruthy();
    expect(requests.at(-1).params).toEqual({ status: 'maintenance' });
  });

  test('adds a bike, shows its QR code once and reloads the list', async () => {
    const requests = mockApi((config) => {
      if (config.method === 'post') {
        return [201, {
          bike_id: 9, station_id: 1, status: 'available',
          qr_code: 'PT-abc', qr_data_url: 'data:image/png;base64,AAAA',
        }];
      }
      if (config.url === '/stations') return [200, STATIONS];
      return [200, BIKES];
    });

    renderApp('/admin/bikes');
    await screen.findByRole('heading', { name: 'Bike 1' });
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Station' }), '1');
    await userEvent.click(screen.getByRole('button', { name: 'Add bike' }));

    const qr = await screen.findByRole('img', { name: 'QR code for bike 9' });
    expect(qr.getAttribute('src')).toBe('data:image/png;base64,AAAA');
    expect(screen.getByText('PT-abc')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Print QR code' })).toBeTruthy();

    const post = requests.find((request) => request.method === 'post');
    expect(JSON.parse(post.data)).toEqual({ station_id: 1 }); // a number, and no empty lock_device_id
    await waitFor(() => expect(requests.filter((request) => request.url === '/bikes'
      && request.method === 'get').length).toBe(2));

    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('img', { name: 'QR code for bike 9' })).toBeNull();
  });

  test('keeps what was typed when adding fails', async () => {
    mockApi((config) => {
      if (config.method === 'post') return [409, { error: 'Station is full' }];
      if (config.url === '/stations') return [200, STATIONS];
      return [200, BIKES];
    });

    renderApp('/admin/bikes');
    await screen.findByRole('heading', { name: 'Bike 1' });
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Station' }), '1');
    await userEvent.type(screen.getByRole('textbox', { name: 'Lock device ID (optional)' }), 'LOCK-7');
    await userEvent.click(screen.getByRole('button', { name: 'Add bike' }));

    expect((await screen.findByRole('alert')).textContent).toContain('Station is full');
    expect(screen.getByRole('textbox', { name: 'Lock device ID (optional)' }).value).toBe('LOCK-7');
    expect(screen.getByRole('combobox', { name: 'Station' }).value).toBe('1');
  });

  test('changes a bike status and shows the API message when it is refused', async () => {
    let refuse = false;
    const requests = mockApi((config) => {
      if (config.method === 'patch') {
        return refuse ? [409, { error: 'Cannot change status while bike is rented' }] : [200, {}];
      }
      if (config.url === '/stations') return [200, STATIONS];
      return [200, BIKES];
    });

    renderApp('/admin/bikes');
    await screen.findByRole('heading', { name: 'Bike 1' });
    await userEvent.click(screen.getByRole('button', { name: 'Set to maintenance' }));
    await waitFor(() => expect(requests.some((request) => request.method === 'patch')).toBe(true));
    const patch = requests.find((request) => request.method === 'patch');
    expect(patch.url).toBe('/bikes/1/status');
    expect(JSON.parse(patch.data)).toEqual({ status: 'maintenance' });

    refuse = true;
    await userEvent.click(await screen.findByRole('button', { name: 'Set available' }));
    expect((await screen.findByRole('alert')).textContent)
      .toContain('Bike 3: Cannot change status while bike is rented');
  });

  test('shows the error and tries again', async () => {
    let attempt = 0;
    mockApi((config) => {
      if (config.url === '/stations') return [200, STATIONS];
      attempt += 1;
      return attempt === 1 ? [503, { error: 'Service unavailable' }] : [200, []];
    });

    renderApp('/admin/bikes');
    expect(await screen.findByRole('alert')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('No bikes yet. Add one above.')).toBeTruthy();
  });
});
