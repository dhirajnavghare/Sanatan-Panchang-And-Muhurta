import {
  loadUserProfile,
  saveUserProfile,
  loadUserLocation,
  saveUserLocation,
  DEFAULT_USER_PROFILE,
  POPULAR_GOTRAS,
  POPULAR_ISHTA_DEVATAS,
} from '../src/services/userProfile';
import {
  playTempleBell,
  playShankhNaad,
  triggerHaptic,
  TEMPLE_BELL_HARMONICS,
} from '../src/services/sacredAudio';
import {
  scheduleDailySacredReminders,
  presentTestNotification,
  ensureOfflineNotificationChannels,
  getOfflineCapabilityReport,
} from '../src/services/sacredNotifications';
import * as Notifications from 'expo-notifications';
import { createAudioPlayer } from 'expo-audio';
import { calculatePanchang, PRESET_CITIES } from '../src/core/panchang';

describe('User Profile, Sacred Audio & Notifications Tests', () => {
  const ujjain = PRESET_CITIES[0];
  const panchang = calculatePanchang(new Date('2026-11-10T12:00:00Z'), ujjain);

  describe('Devotee Profile Persistence & Gotra Registry', () => {
    it('should load default profile if none exists', async () => {
      const profile = await loadUserProfile();
      expect(profile).toBeDefined();
      expect(typeof profile.audioEnabled).toBe('boolean');
      expect(typeof profile.hapticsEnabled).toBe('boolean');
      expect(typeof profile.notificationsEnabled).toBe('boolean');
    });

    it('should save and update user profile attributes', async () => {
      const testProfile = {
        ...DEFAULT_USER_PROFILE,
        name: 'आर्यभट्ट',
        gotra: 'Kashyapa (कश्यप)',
        ishtaDevata: 'Lord Shiva / Mahadeva',
      };

      const saved = await saveUserProfile(testProfile);
      expect(saved).toBe(true);

      const reloaded = await loadUserProfile();
      expect(reloaded.name).toBe('आर्यभट्ट');
      expect(reloaded.gotra).toBe('Kashyapa (कश्यप)');
      expect(reloaded.ishtaDevata).toBe('Lord Shiva / Mahadeva');
    });

    it('should provide comprehensive list of authentic Vedic Gotras and Deities', () => {
      expect(POPULAR_GOTRAS.length).toBeGreaterThanOrEqual(15);
      expect(POPULAR_ISHTA_DEVATAS.length).toBeGreaterThanOrEqual(10);
    });
  });

  describe('Sacred Audio Engine & Acoustic Harmonics', () => {
    it('should have acoustic brass bell harmonics matching Mandir Ghanti acoustics', () => {
      expect(Array.isArray(TEMPLE_BELL_HARMONICS)).toBe(true);
      expect(TEMPLE_BELL_HARMONICS.length).toBe(5);
      expect(TEMPLE_BELL_HARMONICS[0].freq).toBeCloseTo(587.33, 1);
      expect(TEMPLE_BELL_HARMONICS[1].freq).toBeCloseTo(1174.66, 1);
    });

    it('should execute playTempleBell and playShankhNaad and invoke native audio players', async () => {
      expect(() => playTempleBell(0.8)).not.toThrow();
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(createAudioPlayer).toHaveBeenCalled();
      
      const mockPlayer = (createAudioPlayer as jest.Mock).mock.results[0]?.value;
      expect(mockPlayer).toBeDefined();
      expect(mockPlayer.play).toHaveBeenCalled();

      expect(() => playShankhNaad(0.8)).not.toThrow();
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(mockPlayer.play).toHaveBeenCalledTimes(2);
    });

    it('should wait for player load on first tap when isLoaded is false and seek before replay', async () => {
      const mockPlayer = (createAudioPlayer as jest.Mock).mock.results[0]?.value;
      expect(mockPlayer).toBeDefined();
      mockPlayer.play.mockClear();
      mockPlayer.seekTo.mockClear();

      // Simulate cold native player where isLoaded starts false and resolves via playbackStatusUpdate
      let statusCb: ((status: { isLoaded: boolean }) => void) | null = null;
      mockPlayer.isLoaded = false;
      mockPlayer.currentTime = 0;
      mockPlayer.playing = false;
      mockPlayer.addListener = jest.fn((_event: string, cb: (status: { isLoaded: boolean }) => void) => {
        statusCb = cb;
        return { remove: jest.fn() };
      });

      playTempleBell(0.9);
      await new Promise((r) => setTimeout(r, 0));
      expect(mockPlayer.play).not.toHaveBeenCalled();

      mockPlayer.isLoaded = true;
      statusCb!({ isLoaded: true });
      await new Promise((r) => setTimeout(r, 10));
      expect(mockPlayer.play).toHaveBeenCalledTimes(1);

      // Simulate second tap after playback progressed: seeks to 0 then plays
      mockPlayer.currentTime = 1.5;
      playTempleBell(0.9);
      await new Promise((r) => setTimeout(r, 10));
      expect(mockPlayer.seekTo).toHaveBeenCalledWith(0);
      expect(mockPlayer.play).toHaveBeenCalledTimes(2);

      // Simulate Android Media3 STATE_ENDED where isLoaded becomes false again after having loaded once
      mockPlayer.seekTo.mockClear();
      mockPlayer.isLoaded = false;
      mockPlayer.currentTime = 0;
      mockPlayer.playing = false;
      playTempleBell(0.9);
      playShankhNaad(0.9);
      await new Promise((r) => setTimeout(r, 20));
      expect(mockPlayer.seekTo).toHaveBeenCalledWith(0);
      expect(mockPlayer.play).toHaveBeenCalledTimes(4);

      // Clean up mockPlayer extra fields
      delete mockPlayer.isLoaded;
      delete mockPlayer.currentTime;
      delete mockPlayer.playing;
      delete mockPlayer.addListener;
    });

    it('should trigger tactile haptics smoothly without throwing', async () => {
      await expect(triggerHaptic('bead', true)).resolves.not.toThrow();
      await expect(triggerHaptic('quarter', true)).resolves.not.toThrow();
      await expect(triggerHaptic('malaComplete', true)).resolves.not.toThrow();
      await expect(triggerHaptic('tap', true)).resolves.not.toThrow();
    });
  });

  describe('Proactive Sacred Notification Reminders', () => {
    it('should schedule notifications for daily sacred events without errors', async () => {
      const profile = {
        ...DEFAULT_USER_PROFILE,
        notificationsEnabled: true,
      };

      await expect(
        scheduleDailySacredReminders(panchang, profile)
      ).resolves.not.toThrow();
    });

    it('should schedule notifications for daily sacred events including Abhijit and To-Dos', async () => {
      const futureDate = new Date(Date.now() + 3600000);
      const futureDateEnd = new Date(Date.now() + 7200000);

      const customPanchang = {
        ...panchang,
        muhurtas: {
          ...panchang.muhurtas,
          abhijitMuhurta: {
            name: 'Abhijit',
            nameDevanagari: 'अभिजित',
            startTime: futureDate,
            endTime: futureDateEnd,
            isAuspicious: true,
            quality: 'Shubh' as const,
          },
        },
      };

      const mockDayPlans = {
        abhijit_muhurta: {
          taskText: '',
          isCompleted: false,
          updatedAt: Date.now(),
          todos: [{ id: '1', text: 'नया अनुबंध हस्ताक्षर', isCompleted: false, createdAt: Date.now() }],
        },
      };

      const profile = {
        ...DEFAULT_USER_PROFILE,
        notificationsEnabled: true,
        notifications: {
          ...DEFAULT_USER_PROFILE.notifications,
          abhijitAlert: true,
          todoTasksAlert: true,
        },
      };

      await scheduleDailySacredReminders(customPanchang, profile, mockDayPlans);
      expect(Notifications.scheduleNotificationAsync).toHaveBeenCalled();
    });

    it('should present immediate test notification for cosmic alerts', async () => {
      const res = await presentTestNotification(
        '🌟 अभिजित मुहूर्त सक्रिय है',
        'भगवान विष्णु का परम प्रिय विजय काल'
      );
      expect(res).toBe(true);
      expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          content: expect.objectContaining({
            title: '🌟 अभिजित मुहूर्त सक्रिय है',
          }),
          trigger: null,
        })
      );
    });

    it('should cancel all notifications when notificationsEnabled is false', async () => {
      const profile = {
        ...DEFAULT_USER_PROFILE,
        notificationsEnabled: false,
      };

      await scheduleDailySacredReminders(panchang, profile);
      expect(Notifications.cancelAllScheduledNotificationsAsync).toHaveBeenCalled();
    });

    it('should pre-schedule rolling multi-day notifications offline for 7 days ahead', async () => {
      const profile = {
        ...DEFAULT_USER_PROFILE,
        notificationsEnabled: true,
        notifications: {
          ...DEFAULT_USER_PROFILE.notifications,
          brahmaMuhurtaAlert: true,
          abhijitAlert: true,
          rahuKaalAlert: true,
          sandhyaDeepamAlert: true,
        },
      };

      await scheduleDailySacredReminders(panchang, profile, undefined, 'Asia/Kolkata', 7, ujjain);
      expect(Notifications.scheduleNotificationAsync).toHaveBeenCalled();
    });

    it('should configure offline notification channels and report 100% offline autonomy', async () => {
      await ensureOfflineNotificationChannels();
      const report = getOfflineCapabilityReport();
      expect(report.isOfflineEphemerisReady).toBe(true);
      expect(report.isNotificationChannelsConfigured).toBe(true);
      expect(report.zeroNetworkRequired).toBe(true);
      expect(report.offlinePreScheduleDays).toBe(7);
    });

    it('should save and load user location for 100% offline persistence', async () => {
      const varanasi = PRESET_CITIES.find((c) => c.name === 'Varanasi') || PRESET_CITIES[1];
      const saved = await saveUserLocation(varanasi);
      expect(saved).toBe(true);

      const loaded = await loadUserLocation();
      expect(loaded.name).toBe(varanasi.name);
      expect(loaded.latitude).toBeCloseTo(varanasi.latitude, 2);
      expect(loaded.longitude).toBeCloseTo(varanasi.longitude, 2);
    });
  });
});
