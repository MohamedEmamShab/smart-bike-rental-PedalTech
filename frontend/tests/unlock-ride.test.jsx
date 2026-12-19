import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import api, { setToken } from '../src/api/client.js';
import { makeToken, mockApi, renderApp } from './helpers.jsx';

const scannerState = vi.hoisted(() => ({ instance: null }));

vi.mock('html5-qrcode', () => ({
  Html5Qrcode: class {
    constructor(id) {
      this.id = id;
      this.isScanning = false;
      scannerState.instance = this;
    }

    getState = () => (this.isScanning ? 2 : 1);

    start = vi.fn(async (_camera, _config, onScan) => {
      this.onScan = onScan;
      if (scannerState.startPromise) await scannerState.startPromise;
      this.isScanning = true;
    });

    stop = vi.fn(async () => {
      this.isScanning = false;
    });

    clear = vi.fn();
  },
}));

vi.mock('../src/pages/RideMap.jsx', async () => {
  const React = await import('react');
  return {
    default: ({ position }) => React.createElement('div', {
      className: 'ride-map',
      'data-testid': 'ride-map',
    }, React.createElement('div', {
      'data-testid': 'bike-marker',
      'data-lat': position.lat,
      'data-lng': position.lng,
    })),
  };
});

beforeEach(() => {
  localStorage.clear();
  setToken(makeToken());
  scannerState.instance = null;
  scannerState.startPromise = null;
});

afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
});

describe('unlock', () => {
  test('submits the manually entered QR payload and navigates to the ride', async () => {
    const requests = mockApi((config) => {
      if (config.url === '/bikes/3/unlock') {
        return [201, { rental: { rental_id: 8 }, lock: { command: 'UNLOCK' } }];
      }
      if (config.url === '/rentals/history') return [200, []];
      throw new Error(`Unexpected request: ${config.url}`);
    });

    renderApp('/unlock/3');
    await userEvent.type(screen.getByRole('textbox', { name: 'Enter code' }), 'QR-0003');
    await userEvent.click(screen.getByRole('button', { name: 'Unlock bike' }));
    expect(await screen.findByText('No active ride.')).toBeTruthy();

    const unlockRequest = requests.find((request) => request.url === '/bikes/3/unlock');
    expect(JSON.parse(unlockRequest.data)).toEqual({ qr_payload: 'QR-0003' });
  });

  test('explains an invalid QR code and keeps the code available for correction', async () => {
    mockApi(() => [400, { error: 'Invalid or expired QR code' }]);
    renderApp('/unlock/3');
    const input = screen.getByRole('textbox', { name: 'Enter code' });
    await userEvent.type(input, 'WRONG');
    await userEvent.click(screen.getByRole('button', { name: 'Unlock bike' }));

    expect((await screen.findByRole('alert')).textContent).toContain(
      'This code does not belong to bike 3. Scan the code on the bike you chose.',
    );
    expect(input.value).toBe('WRONG');
  });

  test('starts camera only after the button, submits a scanned code, and stops scanning', async () => {
    mockApi((config) => {
      if (config.url === '/bikes/3/unlock') return [201, { rental: { rental_id: 8 } }];
      if (config.url === '/rentals/history') return [200, []];
      throw new Error(`Unexpected request: ${config.url}`);
    });

    renderApp('/unlock/3');
    expect(scannerState.instance).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Scan QR code' }));
    await waitFor(() => expect(scannerState.instance.isScanning).toBe(true));

    await act(async () => scannerState.instance.onScan('QR-0003'));
    expect(await screen.findByText('No active ride.')).toBeTruthy();
    expect(scannerState.instance.stop).toHaveBeenCalledOnce();
  });

  test('stops the camera when leaving the unlock page', async () => {
    mockApi(() => [200, []]);
    const { unmount } = renderApp('/unlock/3');
    await userEvent.click(screen.getByRole('button', { name: 'Scan QR code' }));
    await waitFor(() => expect(scannerState.instance.isScanning).toBe(true));

    unmount();
    await waitFor(() => expect(scannerState.instance.stop).toHaveBeenCalledOnce());
    expect(scannerState.instance.clear).toHaveBeenCalledOnce();
  });

  test('stops a scanner that is starting when leaving the unlock page', async () => {
    let finishStart;
    scannerState.startPromise = new Promise((resolve) => {
      finishStart = resolve;
    });
    mockApi(() => [200, []]);
    const { unmount } = renderApp('/unlock/3');

    await userEvent.click(screen.getByRole('button', { name: 'Scan QR code' }));
    await waitFor(() => expect(scannerState.instance?.start).toHaveBeenCalledOnce());
    expect(scannerState.instance.isScanning).toBe(false);
    vi.spyOn(scannerState.instance, 'getState').mockReturnValue(2);

    unmount();
    expect(scannerState.instance.stop).toHaveBeenCalled();
    finishStart();
    await waitFor(() => expect(scannerState.instance.isScanning).toBe(false));
    expect(scannerState.instance.clear).toHaveBeenCalled();
  });

  test('shows conflict links and handles admin access errors', async () => {
    const answers = [409, 403];
    mockApi(() => {
      const status = answers.shift();
      return status === 409
        ? [409, { error: 'You already have an active ride' }]
        : [403, { error: 'Forbidden' }];
    });
    const user = userEvent.setup();
    const { unmount } = renderApp('/unlock/3');

    await user.type(screen.getByRole('textbox', { name: 'Enter code' }), 'QR-0003');
    await user.click(screen.getByRole('button', { name: 'Unlock bike' }));
    expect((await screen.findByRole('alert')).textContent).toContain('You already have an active ride');
    expect(screen.getByRole('link', { name: 'Browse bikes' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'View your active ride' })).toBeTruthy();

    unmount();
    setToken(makeToken({ role: 'admin' }));
    renderApp('/unlock/3');
    await user.type(screen.getByRole('textbox', { name: 'Enter code' }), 'QR-0003');
    await user.click(screen.getByRole('button', { name: 'Unlock bike' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Only riders can unlock bikes.');
  });
});

describe('active ride', () => {
  test('shows a friendly no-active-ride state with a stations link', async () => {
    mockApi(() => [200, []]);
    renderApp('/ride');
    expect(await screen.findByText('No active ride.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Find a bike' }).getAttribute('href')).toBe('/stations');
  });

  test('restores active ride, limits return stations, and shows its end summary', async () => {
    const requests = mockApi((config) => {
      if (config.url === '/rentals/history') {
        return [200, [{
          rental_id: 12,
          bike_id: 3,
          start_time: new Date(Date.now() - 70_000).toISOString(),
          start_station_name: 'Starting station',
          status: 'active',
        }]];
      }
      if (config.url === '/bikes/3/location') return [200, { lat: null, lng: null }];
      if (config.url === '/stations') {
        return [200, [
          { station_id: 1, name: 'Open and free', status: 'active', docked_bikes: 2, capacity: 5 },
          { station_id: 2, name: 'Closed', status: 'inactive', docked_bikes: 1, capacity: 5 },
          { station_id: 3, name: 'Full', status: 'active', docked_bikes: 5, capacity: 5 },
        ]];
      }
      if (config.url === '/rentals/12/end') {
        return [200, {
          status: 'completed',
          distance_km: 2.5,
          co2_saved_g: 450,
          calories_burned: 72,
          minutes: 5,
          total_cost: 3.25,
          outstanding_amount: 1.25,
        }];
      }
      throw new Error(`Unexpected request: ${config.url}`);
    });

    renderApp('/ride');
    expect(await screen.findByRole('heading', { name: 'Bike 3' })).toBeTruthy();
    const timer = screen.getByRole('timer');
    expect(timer.textContent).toMatch(/^00:01:/);
    const firstTimerValue = timer.textContent;
    await act(async () => new Promise((resolve) => setTimeout(resolve, 1100)));
    expect(timer.textContent).not.toBe(firstTimerValue);
    expect(await screen.findByText('Bike location is not available yet.')).toBeTruthy();

    const stationSelect = screen.getByRole('combobox', { name: 'Return station' });
    expect(stationSelect.querySelectorAll('option')).toHaveLength(2);
    expect(stationSelect.textContent).toContain('Open and free');
    expect(stationSelect.textContent).not.toContain('Closed');
    expect(stationSelect.textContent).not.toContain('Full');
    await userEvent.selectOptions(stationSelect, '1');
    await userEvent.click(screen.getByRole('button', { name: 'End ride' }));

    expect(await screen.findByRole('heading', { name: 'Ride summary' })).toBeTruthy();
    expect(screen.getByText('2.50 km')).toBeTruthy();
    expect(screen.getByText('450 g')).toBeTruthy();
    expect(screen.getByText('72 kcal')).toBeTruthy();
    expect(screen.getByText('5 min')).toBeTruthy();
    expect(screen.getByText('EGP 3.25')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain('Still to pay: EGP 1.25');

    const endRequest = requests.find((request) => request.url === '/rentals/12/end');
    expect(JSON.parse(endRequest.data)).toEqual({ end_station_id: 1 });
    expect(requests.some((request) => request.url === '/bikes/3/location')).toBe(true);
  });

  test('keeps the last bike location and warns if a later location poll fails', async () => {
    let locationRequests = 0;
    mockApi((config) => {
      if (config.url === '/rentals/history') {
        return [200, [{
          rental_id: 12,
          bike_id: 3,
          start_time: new Date().toISOString(),
          status: 'active',
        }]];
      }
      if (config.url === '/bikes/3/location') {
        locationRequests += 1;
        return locationRequests === 1
          ? [200, { lat: 30.1, lng: 31.2 }]
          : [503, { error: 'Location unavailable' }];
      }
      if (config.url === '/stations') return [200, []];
      throw new Error(`Unexpected request: ${config.url}`);
    });

    renderApp('/ride');
    expect(await screen.findByTestId('ride-map')).toBeTruthy();
    expect(screen.getByTestId('bike-marker').getAttribute('data-lat')).toBe('30.1');
    expect(await screen.findByText(
      /Showing the last known position, which may be old/,
      {},
      { timeout: 7000 },
    )).toBeTruthy();
    expect(screen.getByTestId('ride-map')).toBeTruthy();
    expect(locationRequests).toBeGreaterThanOrEqual(2);
  }, 10000);
});
