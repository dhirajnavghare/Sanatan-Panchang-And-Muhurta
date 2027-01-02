import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import {
  displayProfileName,
  displayIshtaDevataName,
  displayGotraName,
  getAppTheme,
} from '@/src/utils/theme';
import { getDailyRashiOutlook, ALL_RASHIS } from '@/src/services/rashiBhavishya';
import {
  addTodoToSlot,
  toggleTodoItemWithStatus,
  deleteTodoItemWithStatus,
  getDayPlans,
} from '@/src/services/dayplanner';
import {
  scheduleDailySacredReminders,
  presentTestNotification,
  requestNotificationPermission,
  ensureOfflineNotificationChannels,
} from '@/src/services/sacredNotifications';
import { calculatePanchang, PRESET_CITIES } from '@/src/core/panchang';
import { DEFAULT_USER_PROFILE } from '@/src/services/userProfile';
import {
  APP_TOUR_VERSION,
  getTourPersistenceSnapshot,
  markTourSectionCompleted,
  saveTourVersionSeen,
} from '@/src/services/appTour';

describe('Zero-Pending Coverage Expansion (Theme, Rashi, DayPlanner, Notifications & Tour Migration)', () => {
  const originalOS = Platform.OS;

  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
  });

  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { value: originalOS, configurable: true });
    jest.restoreAllMocks();
  });

  describe('theme.ts display localization helpers', () => {
    it('localizes default/empty profile names and preserves custom names', () => {
      expect(displayProfileName('', true)).toBe('साधक');
      expect(displayProfileName('साधक', false)).toBe('Sadhak');
      expect(displayProfileName('Sadhak', true)).toBe('साधक');
      expect(displayProfileName('  Dhiraj  ', false)).toBe('Dhiraj');
    });

    it('localizes preset Ishta Devata names and preserves custom entries', () => {
      expect(displayIshtaDevataName('', true)).toBe('भगवान शिव / महादेव');
      expect(displayIshtaDevataName('', false)).toBe('Lord Shiva / Mahadeva');
      expect(displayIshtaDevataName('Lord Sri Krishna', true)).toBe('भगवान श्री कृष्ण');
      expect(displayIshtaDevataName('भगवान श्री कृष्ण', false)).toBe('Lord Sri Krishna');
      expect(displayIshtaDevataName('Maa Chamunda', true)).toBe('Maa Chamunda');
    });

    it('localizes Gotra names with/without parenthetical Devanagari and preserves custom values', () => {
      expect(displayGotraName('', true)).toBe('');
      expect(displayGotraName('Bharadvaja', true)).toBe('भारद्वाज');
      expect(displayGotraName('भारद्वाज', false)).toBe('Bharadvaja');
      expect(displayGotraName('Custom (कस्टम)', true)).toBe('कस्टम');
      expect(displayGotraName('Custom (कस्टम)', false)).toBe('Custom');
      expect(displayGotraName('SandilyaCustom', false)).toBe('SandilyaCustom');
      expect(getAppTheme(true).bg).toBeTruthy();
      expect(getAppTheme(false).bg).toBeTruthy();
    });
  });

  describe('rashiBhavishya.ts all 12 transit houses, weekday upays, and invalid index clamping', () => {
    it('covers all 12 houses, all 7 weekdays, and clamps non-finite/out-of-range indices', () => {
      expect(ALL_RASHIS).toHaveLength(12);
      for (let house = 0; house < 12; house++) {
        const res = getDailyRashiOutlook(0, house, new Date('2026-11-08T12:00:00Z'), 'Asia/Kolkata');
        expect(res.transitHouse).toBe(house + 1);
        expect(res.houseTitleHi).toBeTruthy();
        expect(res.houseTitleEn).toBeTruthy();
      }
      for (let d = 0; d < 7; d++) {
        const date = new Date(Date.UTC(2026, 10, 1 + d, 12, 0, 0));
        const res = getDailyRashiOutlook(3, 5, date);
        expect(res.satvikActionHi).toBeTruthy();
        expect(res.satvikActionEn).toBeTruthy();
      }
      expect(getDailyRashiOutlook(Number.NaN, 99, new Date()).rashi.index).toBe(0);
      expect(getDailyRashiOutlook(-5, -2, new Date()).rashi.index).toBe(0);
      expect(getDailyRashiOutlook(99, 12, new Date()).rashi.index).toBe(11);
    });
  });

  describe('dayplanner.ts toggle/delete status wrappers & storage failure propagation', () => {
    it('reports failed=false on normal toggle/delete and failed=true when AsyncStorage.setItem rejects', async () => {
      const dateKey = '2026-11-08';
      const afterAdd = await addTodoToSlot(dateKey, 'brahma', 'Meditation');
      const todoId = afterAdd.brahma.todos?.[0].id ?? '';
      expect(todoId).toBeTruthy();

      const toggled = await toggleTodoItemWithStatus(dateKey, 'brahma', todoId);
      expect(toggled.failed).toBe(false);
      expect(toggled.plans.brahma.todos?.[0].isCompleted).toBe(true);

      const missingToggle = await toggleTodoItemWithStatus(dateKey, 'missing', 'none');
      expect(missingToggle.failed).toBe(false);

      jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('disk full'));
      const failToggle = await toggleTodoItemWithStatus(dateKey, 'brahma', todoId);
      expect(failToggle.failed).toBe(true);

      jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('disk full'));
      const failDelete = await deleteTodoItemWithStatus(dateKey, 'brahma', todoId);
      expect(failDelete.failed).toBe(true);

      const okDelete = await deleteTodoItemWithStatus(dateKey, 'brahma', todoId);
      expect(okDelete.failed).toBe(false);
      expect((await getDayPlans(dateKey)).brahma).toBeUndefined();
    });
  });

  describe('sacredNotifications.ts platform caps, permission denials & non-destructive cancel order', () => {
    it('returns early on web without throwing or scheduling', async () => {
      Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });
      const panchang = calculatePanchang('2026-11-08', PRESET_CITIES[0]);
      expect(await requestNotificationPermission()).toBe(false);
      expect(await presentTestNotification('Title', 'Body')).toBe(false);
      expect(await scheduleDailySacredReminders(panchang, DEFAULT_USER_PROFILE)).toEqual({
        scheduled: 0,
        permissionGranted: false,
      });
    });

    it('handles channel setup errors, permission denials, and caps iOS at 60 / Android at 200', async () => {
      const panchang = calculatePanchang('2026-11-08', PRESET_CITIES[0]);
      Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
      jest.spyOn(Notifications, 'setNotificationChannelAsync').mockRejectedValueOnce(new Error('no channel'));
      await expect(ensureOfflineNotificationChannels()).resolves.toBeUndefined();

      jest.spyOn(Notifications, 'getPermissionsAsync').mockResolvedValueOnce({ status: 'denied' } as never);
      jest.spyOn(Notifications, 'requestPermissionsAsync').mockResolvedValueOnce({ status: 'denied' } as never);
      const denied = await scheduleDailySacredReminders(panchang, {
        ...DEFAULT_USER_PROFILE,
        notificationsEnabled: true,
      });
      expect(denied.permissionGranted).toBe(false);
      expect(denied.scheduled).toBe(0);
      expect(Notifications.cancelAllScheduledNotificationsAsync).not.toHaveBeenCalled();

      // Verify Android schedules <= 200 & cancels only after candidates are computed
      const callOrder: string[] = [];
      jest.spyOn(Notifications, 'getPermissionsAsync').mockResolvedValue({ status: 'granted' } as never);
      jest.spyOn(Notifications, 'cancelAllScheduledNotificationsAsync').mockImplementation(async () => {
        callOrder.push('cancel');
      });
      jest.spyOn(Notifications, 'scheduleNotificationAsync').mockImplementation(async () => {
        callOrder.push('schedule');
        return 'id';
      });
      const androidRes = await scheduleDailySacredReminders(
        panchang,
        {
          ...DEFAULT_USER_PROFILE,
          notificationsEnabled: true,
          notifications: {
            abhijitAlert: true,
            brahmaMuhurtaAlert: true,
            rahuKaalAlert: true,
            sandhyaDeepamAlert: true,
            choghadiyaAlert: true,
            todoTasksAlert: true,
            ekadashiAlert: true,
            pradoshAlert: true,
            chandrodayaAlert: true,
          },
        },
        undefined,
        'Asia/Kolkata',
        10,
        PRESET_CITIES[0],
        'en'
      );
      expect(androidRes.permissionGranted).toBe(true);
      expect(androidRes.scheduled).toBeLessThanOrEqual(200);
      if (androidRes.scheduled > 0) {
        expect(callOrder[0]).toBe('cancel');
        expect(callOrder[1]).toBe('schedule');
      }

      // Verify iOS cap <= 60
      Object.defineProperty(Platform, 'OS', { value: 'ios', configurable: true });
      const iosRes = await scheduleDailySacredReminders(
        panchang,
        {
          ...DEFAULT_USER_PROFILE,
          notificationsEnabled: true,
          notifications: {
            abhijitAlert: true,
            brahmaMuhurtaAlert: true,
            rahuKaalAlert: true,
            sandhyaDeepamAlert: true,
            choghadiyaAlert: true,
            todoTasksAlert: true,
            ekadashiAlert: true,
            pradoshAlert: true,
            chandrodayaAlert: true,
          },
        },
        undefined,
        'Asia/Kolkata',
        10,
        PRESET_CITIES[0],
        'hi'
      );
      expect(iosRes.scheduled).toBeLessThanOrEqual(60);
    });
  });

  describe('appTour.ts v1 -> v2 migration and corrupt storage handling', () => {
    it('flags needsWhatsNewOnly for v1 completed users and handles corrupt JSON gracefully', async () => {
      await AsyncStorage.setItem('@sanatan_app_tour_completed_v1', 'true');
      await AsyncStorage.setItem('@sanatan_app_tour_completed_sections_v1', '{broken-json');
      await saveTourVersionSeen(1);

      const snap = await getTourPersistenceSnapshot();
      expect(snap.hasCompletedTour).toBe(true);
      expect(snap.needsWhatsNewOnly).toBe(true);
      expect(snap.completedSections).toEqual([]);

      await markTourSectionCompleted('muhurta');
      await saveTourVersionSeen(APP_TOUR_VERSION);
      const updated = await getTourPersistenceSnapshot();
      expect(updated.completedSections).toContain('muhurta');
      expect(updated.needsWhatsNewOnly).toBe(false);
    });
  });
});
