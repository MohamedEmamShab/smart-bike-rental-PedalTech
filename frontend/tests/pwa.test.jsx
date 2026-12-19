import { afterEach, describe, expect, test, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import OfflineBanner from '../src/components/OfflineBanner.jsx';
import InstallButton from '../src/components/InstallButton.jsx';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('offline banner', () => {
  test('is hidden online and follows the offline and online events', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    render(<OfflineBanner />);
    expect(screen.queryByRole('status')).toBeNull();

    act(() => { window.dispatchEvent(new Event('offline')); });
    expect(screen.getByRole('status').textContent).toBe('You are offline. Showing saved data.');

    act(() => { window.dispatchEvent(new Event('online')); });
    expect(screen.queryByRole('status')).toBeNull();
  });

  test('shows straight away when the page opens offline', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    render(<OfflineBanner />);
    expect(screen.getByRole('status')).toBeTruthy();
  });
});

// What Chrome sends: an event with prompt() and a userChoice promise
function installEvent(outcome = 'accepted') {
  const event = new Event('beforeinstallprompt', { cancelable: true });
  event.prompt = vi.fn();
  event.userChoice = Promise.resolve({ outcome });
  return event;
}

describe('install button', () => {
  test('stays hidden until the browser says the app can be installed', () => {
    render(<InstallButton />);
    expect(screen.queryByRole('button', { name: 'Install app' })).toBeNull();
  });

  test('keeps the event, opens the browser prompt and then hides', async () => {
    render(<InstallButton />);
    const event = installEvent();
    act(() => { window.dispatchEvent(event); });
    expect(event.defaultPrevented).toBe(true);

    await userEvent.click(screen.getByRole('button', { name: 'Install app' }));
    expect(event.prompt).toHaveBeenCalledOnce();
    expect(screen.queryByRole('button', { name: 'Install app' })).toBeNull();
  });

  test('hides after the app is installed another way', () => {
    render(<InstallButton />);
    act(() => { window.dispatchEvent(installEvent()); });
    expect(screen.getByRole('button', { name: 'Install app' })).toBeTruthy();

    act(() => { window.dispatchEvent(new Event('appinstalled')); });
    expect(screen.queryByRole('button', { name: 'Install app' })).toBeNull();
  });
});
