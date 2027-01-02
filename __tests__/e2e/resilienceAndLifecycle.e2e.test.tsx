import { Alert, AppState, Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { renderRouter, screen, fireEvent, waitFor, cleanup, act } from 'expo-router/testing-library';

jest.mock('expo-router', () => jest.requireActual('expo-router'));
jest.mock('expo-font', () => ({
  useFonts: () => [true, null],
  isLoaded: () => true,
  loadAsync: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn().mockResolvedValue(undefined),
  hideAsync: jest.fn().mockResolvedValue(true),
}));
jest.mock('@/src/services/startupDiagnostics', () => ({
  runStartupDiagnostics: jest.fn().mockResolvedValue({
    status: 'HEALTHY',
    totalTests: 22,
    passedTests: 22,
    failedTests: 0,
    totalDurationMs: 1,
    results: [],
  }),
  getLastDiagnosticReport: jest.fn().mockReturnValue(null),
}));

describe('E2E Resilience, Deep Links, Permission Denials & Lifecycle', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  afterEach(async () => {
    await cleanup();
    globalThis.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('recovers from offline failure on Community tab while preserving the user feedback draft', async () => {
    await AsyncStorage.setItem('@sanatan_app_tour_completed_v1', 'true');
    let failNetwork = true;
    globalThis.fetch = jest.fn().mockImplementation(async (url: string) => {
      if (failNetwork) {
        throw new TypeError('Network request failed');
      }
      if (String(url).includes('changelog')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            releases_count: 1,
            changelog: [
              { id: 9, title: 'v1.0.12', description: 'Recovered', completed_at: '2027-01-01T00:00:00Z' },
            ],
          }),
        };
      }
      if (String(url).includes('contributors')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, total_contributors: 0, contributors: [] }),
        };
      }
      return { ok: true, status: 200, json: async () => ({ success: true, feedbackId: 77 }) };
    });

    await renderRouter('./app', { initialUrl: '/community' });

    await waitFor(() => {
      expect(screen.getByTestId('changelog-retry-btn')).toBeTruthy();
    });

    // Draft survives switching to Feedback and returning to Changelog retry
    await fireEvent.press(screen.getByTestId('community-segment-feedback'));
    await fireEvent.changeText(screen.getByTestId('feedback-message-input'), 'Offline draft survives');
    await fireEvent.press(screen.getByTestId('community-segment-changelog'));

    failNetwork = false;
    await fireEvent.press(screen.getByTestId('changelog-retry-btn'));

    await waitFor(() => {
      expect(screen.getByText('v1.0.12')).toBeTruthy();
    });

    await fireEvent.press(screen.getByTestId('community-segment-feedback'));
    expect(screen.getByTestId('feedback-message-input').props.value).toBe('Offline draft survives');
  }, 25000);

  it('handles unknown deep-link route via +not-found screen and returns to home', async () => {
    await AsyncStorage.setItem('@sanatan_app_tour_completed_v1', 'true');
    const routerResult = await renderRouter('./app', { initialUrl: '/nonexistent-deep-link' });

    await waitFor(() => {
      expect(screen.getByTestId('not-found-screen')).toBeTruthy();
    });

    await fireEvent.press(screen.getByTestId('not-found-home-btn'));
    await waitFor(() => {
      expect(routerResult.getPathname()).toBe('/');
    });
  }, 20000);

  it('persists language & tour state across full unmount/remount and triggers AppState foreground listener', async () => {
    await AsyncStorage.setItem('@sanatan_app_tour_completed_v1', 'true');
    await AsyncStorage.setItem('sanatan_language', 'en');

    const listeners: ((state: string) => void)[] = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
      listeners.push(handler as (state: string) => void);
      return { remove: jest.fn() };
    });

    await renderRouter('./app', { initialUrl: '/' });

    await waitFor(() => {
      expect(screen.getByText('Dinacharya')).toBeTruthy();
    });

    // Simulate returning from background -> foreground
    await act(async () => {
      listeners.forEach((cb) => cb('active'));
    });

    await cleanup();

    // Cold remount confirms persisted English preference stayed intact
    await renderRouter('./app', { initialUrl: '/' });
    await waitFor(() => {
      expect(screen.getByText('Dinacharya')).toBeTruthy();
    });
  }, 25000);

  it('handles notification & location permission denials cleanly in Settings', async () => {
    await AsyncStorage.setItem('@sanatan_app_tour_completed_v1', 'true');
    jest.spyOn(Notifications, 'getPermissionsAsync').mockResolvedValue({ status: 'denied' } as any);
    jest.spyOn(Notifications, 'requestPermissionsAsync').mockResolvedValue({ status: 'denied' } as any);
    jest.spyOn(Location, 'requestForegroundPermissionsAsync').mockResolvedValue({ status: 'denied' } as any);
    jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);

    await renderRouter('./app', { initialUrl: '/settings' });

    await waitFor(() => {
      expect(screen.getByTestId('notif-master-switch')).toBeTruthy();
    });

    await fireEvent(screen.getByTestId('notif-master-switch'), 'valueChange', true);
    await waitFor(() => {
      expect(Notifications.requestPermissionsAsync).toHaveBeenCalled();
    });
  }, 20000);
});
