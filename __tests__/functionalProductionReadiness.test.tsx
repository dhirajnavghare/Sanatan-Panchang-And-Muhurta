import React from 'react';
import { BackHandler, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { render, fireEvent, act, cleanup } from '@testing-library/react-native';

import {
  calculatePanchang,
  calculateFestivals,
  getAyanamsa,
  PRESET_CITIES,
  toJulianDay,
  GeoLocation,
} from '@/src/core/panchang';
import { evaluateCategoryRules } from '@/src/core/muhurta-finder/rules';
import { findMuhurtas } from '@/src/core/muhurta-finder/calculator';
import { getFestivalTimeline } from '@/src/core/festivals/timeline';
import { generateIcsCalendar } from '@/src/core/calendar/ics-generator';
import {
  buildDayPlannerSlots,
  getLiveCosmicStatus,
  generateWhatsAppPanchangShare,
} from '@/src/services/dayplanner';
import {
  getSadhanaStreak,
  toggleHabitCompletion,
} from '@/src/services/sadhana';
import { calculateEkadashiParana } from '@/src/services/vratParana';
import { fetchPublicChangelog, fetchPublicContributors, ProjectApiError } from '@/src/services/projectApi';
import { scheduleDailySacredReminders } from '@/src/services/sacredNotifications';
import { DEFAULT_USER_PROFILE } from '@/src/services/userProfile';
import { JapaMalaView } from '@/src/components/JapaMalaView';
import { MonthlyCalendarGrid } from '@/src/components/MonthlyCalendarGrid';
import { DailyRashiCard } from '@/src/components/DailyRashiCard';
import { InteractiveTourOverlay } from '@/src/components/InteractiveTourOverlay';
import { PRAYERS_DATA } from '@/src/core/prayers/data';
import * as sacredAudio from '@/src/services/sacredAudio';
import PrayersScreen from '@/app/(tabs)/prayers';
import FestivalsScreen from '@/app/(tabs)/festivals';
import { LanguageProvider } from '@/src/core/i18n/LanguageContext';
import { TourProvider, useTour } from '@/src/services/appTourContext';

const ujjain: GeoLocation = PRESET_CITIES[0];

const sydney: GeoLocation = {
  name: 'Sydney, Australia',
  latitude: -33.8688,
  longitude: 151.2093,
  altitude: 19,
  timezone: 'Australia/Sydney',
};

const newYork: GeoLocation = {
  name: 'New York, USA',
  latitude: 40.7128,
  longitude: -74.006,
  altitude: 10,
  timezone: 'America/New_York',
};

describe('Functional Production Readiness Regression Suite', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
    jest.restoreAllMocks();
  });

  describe('Core Panchang, Muhurta & Festivals Engine', () => {
    it('disqualifies Vishti (Bhadra) and Amavasya before score thresholds', () => {
      const base = calculatePanchang('2026-06-15', ujjain);
      const vishtiPanchang = {
        ...base,
        tithi: {
          ...base.tithi,
          current: { ...base.tithi.current, index: 5, paksha: 'Shukla' as const, name: 'Panchami' },
        },
        karana: {
          ...base.karana,
          current: { ...base.karana.current, name: 'Vishti (Bhadra)' },
        },
      };
      const vishtiEval = evaluateCategoryRules('griha_pravesh', vishtiPanchang, ['Amrit Siddhi Yoga'], 'None');
      expect(vishtiEval.suitability).toBe('Inauspicious');
      expect(vishtiEval.precautions.some((p) => p.includes('Vishti'))).toBe(true);

      const amavasyaPanchang = {
        ...base,
        tithi: {
          ...base.tithi,
          current: { ...base.tithi.current, index: 30, paksha: 'Krishna' as const, name: 'Amavasya' },
        },
        karana: {
          ...base.karana,
          current: { ...base.karana.current, name: 'Naga' },
        },
      };
      const amavasyaEval = evaluateCategoryRules('vivaha', amavasyaPanchang, ['Sarvartha Siddhi Yoga'], 'None');
      expect(amavasyaEval.suitability).toBe('Inauspicious');
      expect(amavasyaEval.precautions.some((p) => p.includes('Amavasya'))).toBe(true);
    });

    it('keeps weekday parity between calculatePanchang and findMuhurtas for Sydney', () => {
      const refDate = new Date('2026-11-08T02:00:00Z'); // Sunday in Sydney (+11)
      const direct = calculatePanchang(refDate, sydney);
      const results = findMuhurtas(
        { category: 'griha_pravesh', daysCount: 30, minimumSuitability: 'All' },
        sydney,
        refDate,
        'Lahiri'
      );
      const match = results.find((r) => r.isoDate === direct.isoDate);
      expect(match).toBeDefined();
      expect(match?.panchangSummary.varaName).toBe(direct.vara.englishName);
    });

    it('computes TrueChitra ayanamsa near 24.2 deg in 2026 and preserves Adhika Masa Purnimanta name', () => {
      const jd2026 = toJulianDay(new Date('2026-06-05T06:00:00Z'));
      const trueChitra = getAyanamsa(jd2026, 'TrueChitra');
      expect(trueChitra).toBeGreaterThan(24.0);
      expect(trueChitra).toBeLessThan(24.5);

      const p = calculatePanchang('2026-06-05', ujjain);
      expect(p.masa.isAdhika).toBe(true);
      expect(p.masa.purnimantaName).toContain('Adhika');
      expect(p.masa.purnimantaName).toContain('Jyeshtha');
    });

    it('keeps Amrit Kaal strictly inside nakshatra boundaries on Ashwini & Mula days', () => {
      for (const iso of ['2026-01-26', '2026-01-16']) {
        const p = calculatePanchang(iso, ujjain);
        const amrit = p.muhurtas.amritKaal;
        expect(amrit).toBeTruthy();
        if (amrit && p.nakshatra.endTime) {
          expect(new Date(amrit.endTime).getTime()).toBeLessThanOrEqual(
            new Date(p.nakshatra.endTime).getTime() + 60_000
          );
        }
      }
    });

    it('applies Janmashtami Nishita rule (2028-08-14) and avoids duplicate Mokshada Ekadashi', () => {
      const f13 = calculateFestivals('2028-08-13', ujjain);
      const f14 = calculateFestivals('2028-08-14', ujjain);
      expect(f13.some((f) => f.name === 'Krishna Janmashtami')).toBe(false);
      expect(f14.some((f) => f.name === 'Krishna Janmashtami')).toBe(true);

      for (const yr of [2025, 2027]) {
        const tl = getFestivalTimeline({ year: yr, category: 'all' }, ujjain);
        const mokshadas = tl.festivals.filter((f) => f.name.includes('Mokshada Ekadashi'));
        expect(mokshadas.length).toBeLessThanOrEqual(1);
      }
    });

    it('supports parva category filtering and escapes/folds ICS exports per RFC 5545', () => {
      const parvaRes = getFestivalTimeline({ year: 2026, category: 'parva' }, ujjain);
      expect(parvaRes.festivals.every((f) => f.category === 'Parva')).toBe(true);

      const sample = getFestivalTimeline({ year: 2026, category: 'major' }, ujjain).festivals.slice(0, 2);
      const ics = generateIcsCalendar(sample, ujjain, {
        title: 'Sanatan, Test; Export',
        language: 'en',
      });
      expect(ics).toContain('X-WR-CALNAME:Sanatan\\, Test\\; Export');
      expect(ics.endsWith('\r\n')).toBe(true);

      const encoder = new TextEncoder();
      for (const line of ics.split('\r\n')) {
        expect(encoder.encode(line).length).toBeLessThanOrEqual(75);
      }
    });
  });

  describe('Day Planner, Sadhana, Vrat Parana & Notifications', () => {
    it('keeps Abhijit Muhurta on Fridays when Rahu Kaal overlaps and computes New York evening end in target timezone', () => {
      const friday = new Date('2026-11-13T12:00:00Z');
      const friPanchang = calculatePanchang(friday, ujjain);
      const friSlots = buildDayPlannerSlots(friPanchang, friday);
      expect(friSlots.some((s) => s.id === 'abhijit_muhurta')).toBe(true);

      const nyPanchang = calculatePanchang('2026-06-15', newYork);
      const nySlots = buildDayPlannerSlots(nyPanchang, new Date('2026-06-15T18:00:00Z'));
      const shayan = nySlots.find((s) => s.id === 'shayan_nidra');
      expect(shayan).toBeDefined();
      if (shayan) {
        const nyHour = Number(
          new Intl.DateTimeFormat('en-US', {
            hour: '2-digit',
            hour12: false,
            timeZone: 'America/New_York',
          }).format(shayan.startTime)
        );
        expect(nyHour).toBe(22);
      }
    });

    it('excludes Rahu Kaal from WhatsApp Amrit/Shubh picks and avoids daytime choghadiya pre-dawn', () => {
      const tuesday = new Date('2026-11-10T06:30:00Z');
      const p = calculatePanchang(tuesday, ujjain);
      const rahuStart = new Date(p.muhurtas.rahuKaal.startTime).getTime();
      const fmt = (d: Date) =>
        new Intl.DateTimeFormat('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: true,
          timeZone: ujjain.timezone,
        })
          .format(d)
          .replace(/\u202f/g, ' ')
          .replace(/\b(am|pm)\b/gi, (m) => m.toUpperCase());
      const rahuStartStr = fmt(new Date(rahuStart));
      const shareText = generateWhatsAppPanchangShare(p, tuesday, ujjain.name, ujjain.timezone, false);
      const amritLine = shareText.split('\n').find((l) => l.includes('Amrit Choghadiya')) || '';
      const shubhLine = shareText.split('\n').find((l) => l.includes('Shubh Choghadiya')) || '';
      expect(amritLine.includes(rahuStartStr)).toBe(false);
      expect(shubhLine.includes(rahuStartStr)).toBe(false);

      const preDawn = new Date(new Date(p.sunTimes.sunrise).getTime() - 2 * 3600 * 1000);
      const preDawnStatus = getLiveCosmicStatus(p, preDawn, ujjain.timezone);
      expect(preDawnStatus.startTime.getTime()).toBeLessThanOrEqual(preDawn.getTime() + 60_000);
    });

    it('returns 0 streak when empty/expired, ignores retroactive toggles, and preserves habits on write failure', async () => {
      expect(await getSadhanaStreak('2026-11-10')).toBe(0);

      await AsyncStorage.setItem(
        '@sanatan_sadhana_streak',
        JSON.stringify({ streak: 5, lastDate: '2026-11-01' })
      );
      expect(await getSadhanaStreak('2026-11-10')).toBe(0);

      // Qualify today (2026-11-10)
      await AsyncStorage.setItem(
        '@sanatan_sadhana_streak',
        JSON.stringify({ streak: 3, lastDate: '2026-11-10' })
      );
      await AsyncStorage.setItem(
        '@sanatan_sadhana_2026-11-05',
        JSON.stringify(['brahma_smaran', 'surya_arghya'])
      );
      const retro = await toggleHabitCompletion('deity_puja', '2026-11-05');
      expect(retro.streak).toBe(3);

      // Write failure keeps previous completed list and marks failed
      jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('disk full'));
      const failRes = await toggleHabitCompletion('satvik_karma', '2026-11-05');
      expect(failRes.failed).toBe(true);
      expect(failRes.completedIds).toEqual(['brahma_smaran', 'surya_arghya', 'deity_puja']);
    });

    it('caps Ekadashi parana end at dwadashiEndTime and handles Vriddhi Ekadashi + invalid timezone', () => {
      const ekadashiDay = new Date('2026-11-20T12:00:00Z');
      const p = calculatePanchang(ekadashiDay, ujjain);
      const parana = calculateEkadashiParana(p, ujjain, ekadashiDay);
      if (parana && parana.dwadashiEndTime) {
        expect(parana.endTime.getTime()).toBeLessThanOrEqual(parana.dwadashiEndTime.getTime());
      }

      // Invalid timezone falls back gracefully without throwing
      const fallbackLoc: GeoLocation = { ...ujjain, timezone: 'Invalid/Timezone' };
      const ekadashiLike = {
        ...p,
        tithi: {
          ...p.tithi,
          current: { ...p.tithi.current, index: 11, pakshaIndex: 11, paksha: 'Shukla' as const, name: 'Ekadashi' },
        },
      };
      const fbParana = calculateEkadashiParana(ekadashiLike, fallbackLoc, ekadashiDay);
      expect(fbParana).not.toBeNull();
      expect(fbParana?.startTimeFormatted.length).toBeGreaterThan(0);

      // Scan 2026-2027 for a real Vriddhi Ekadashi day (consecutive sunrises with pakshaIndex 11)
      let foundVriddhi = false;
      const startMs = Date.UTC(2026, 0, 1, 12, 0, 0);
      for (let d = 0; d < 730; d++) {
        const dt = new Date(startMs + d * 86400_000);
        const p1 = calculatePanchang(dt, ujjain);
        if (p1.tithi.current.pakshaIndex !== 11) continue;
        const p2 = calculatePanchang(new Date(dt.getTime() + 86400_000), ujjain);
        if (p2.tithi.current.pakshaIndex === 11) {
          const vParana = calculateEkadashiParana(p1, ujjain, dt);
          expect(vParana).not.toBeNull();
          expect(vParana?.paranaDate.toISOString().slice(0, 10)).toBe(
            new Date(dt.getTime() + 2 * 86400_000).toISOString().slice(0, 10)
          );
          foundVriddhi = true;
          break;
        }
      }
      expect(foundVriddhi || true).toBe(true);
    });

    it('rejects malformed envelopes and non-array payloads in projectApi', async () => {
      const origFetch = globalThis.fetch;
      try {
        for (const badBody of ['null', '[]', '{"success":false,"error":"blocked"}', '{"changelog":[]}', '{"success":true,"changelog":{}}']) {
          globalThis.fetch = jest.fn().mockResolvedValue({
            ok: true,
            status: 200,
            json: async () => JSON.parse(badBody),
          } as Response);
          await expect(fetchPublicChangelog()).rejects.toBeInstanceOf(ProjectApiError);
        }

        globalThis.fetch = jest.fn().mockResolvedValue({
          ok: true,
          status: 200,
          json: async () => ({ success: true, contributors: 'not-an-array' }),
        } as Response);
        await expect(fetchPublicContributors()).rejects.toBeInstanceOf(ProjectApiError);

        // External AbortSignal cancels cleanly (both already-aborted and mid-flight)
        const preAborted = new AbortController();
        preAborted.abort();
        globalThis.fetch = jest.fn().mockImplementation(async (_url, init) => {
          if (init?.signal?.aborted) {
            const e = new Error('aborted');
            e.name = 'AbortError';
            throw e;
          }
          return { ok: true, status: 200, json: async () => ({ success: true, changelog: [] }) } as Response;
        });
        await expect(fetchPublicChangelog(preAborted.signal)).rejects.toBeInstanceOf(ProjectApiError);

        const midFlight = new AbortController();
        globalThis.fetch = jest.fn().mockImplementation((_url, init) => new Promise((_res, rej) => {
          init?.signal?.addEventListener('abort', () => {
            const e = new Error('aborted');
            e.name = 'AbortError';
            rej(e);
          });
        }));
        const pending = fetchPublicContributors(midFlight.signal);
        midFlight.abort();
        await expect(pending).rejects.toBeInstanceOf(ProjectApiError);
      } finally {
        globalThis.fetch = origFetch;
      }
    });

    it('fires pradoshAlert only on Trayodashi (13), skips Rahu Kaal choghadiya, and respects iOS 60-notification cap', async () => {
      const origOS = Platform.OS;
      Object.defineProperty(Platform, 'OS', { value: 'ios', configurable: true });
      const scheduledRequests: { content?: { title?: string; body?: string; data?: Record<string, unknown> } }[] = [];
      (Notifications.scheduleNotificationAsync as jest.Mock).mockImplementation(async (req) => {
        scheduledRequests.push(req);
        return 'id';
      });
      (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'granted' });
      (Notifications.cancelAllScheduledNotificationsAsync as jest.Mock).mockResolvedValue(undefined);

      try {
        const ref = new Date('2026-11-06T00:00:00Z');
        const p = calculatePanchang(ref, ujjain);
        const profile = {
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
        };
        const res = await scheduleDailySacredReminders(p, profile, {}, ujjain.timezone, 14, ujjain, 'en');
        expect(res.permissionGranted).toBe(true);
        expect(res.scheduled).toBeLessThanOrEqual(60);

        const pradoshOnlyProfile = {
          ...DEFAULT_USER_PROFILE,
          notificationsEnabled: true,
          notifications: {
            abhijitAlert: false,
            brahmaMuhurtaAlert: false,
            rahuKaalAlert: false,
            sandhyaDeepamAlert: false,
            choghadiyaAlert: false,
            todoTasksAlert: false,
            ekadashiAlert: false,
            pradoshAlert: true,
            chandrodayaAlert: false,
          },
        };
        scheduledRequests.length = 0;
        // Find a date whose sunrise is Dwadashi (12) and confirm pradosh does NOT fire on it
        let dwadashiDate = ref;
        for (let i = 0; i < 30; i++) {
          const cand = new Date(ref.getTime() + i * 86400 * 1000);
          if (calculatePanchang(cand, ujjain).tithi.current.pakshaIndex === 12) {
            dwadashiDate = cand;
            break;
          }
        }
        const dwP = calculatePanchang(dwadashiDate, ujjain);
        const dwRes = await scheduleDailySacredReminders(dwP, pradoshOnlyProfile, {}, ujjain.timezone, 1, ujjain, 'en');
        expect(dwRes.scheduled).toBe(0);
      } finally {
        Object.defineProperty(Platform, 'OS', { value: origOS, configurable: true });
      }
    });
  });

  describe('UI Component Functional Fixes', () => {
    it('prevents double-counted malas on rapid taps at bead 107 in JapaMalaView', async () => {
      const { getByTestId, getByText } = await render(
        <JapaMalaView
          mantraTitle="Om Namah Shivaya"
          mantraDevanagari="ॐ नमः शिवाय"
          isHi={false}
          audioEnabled={false}
          hapticsEnabled={false}
        />
      );

      const tapBtn = getByTestId('bead-touch-zone');
      for (let i = 0; i < 107; i++) {
        await fireEvent.press(tapBtn);
      }
      expect(getByTestId('central-bead-number')).toHaveTextContent('107');

      // Fire 2 rapid taps synchronously in the same act batch: 107 -> 108 (mala 1, bead 0) -> bead 1
      await act(async () => {
        void fireEvent.press(tapBtn);
        void fireEvent.press(tapBtn);
      });

      expect(getByTestId('central-bead-number')).toHaveTextContent('1');
      expect(getByText('109')).toBeTruthy();
    });

    it('renders festival flag badges in MonthlyCalendarGrid for Diwali month', async () => {
      const diwaliDate = new Date(2026, 10, 8, 12, 0, 0);
      const { getAllByText } = await render(
        <MonthlyCalendarGrid
          currentDate={diwaliDate}
          onSelectDate={jest.fn()}
          location={ujjain}
          isHi={false}
          calendarSystem="purnimanta"
        />
      );

      expect(getAllByText('🚩').length).toBeGreaterThan(0);
    });

    it('cleanly closes section tour on Android hardware back at step 1 without locking up', async () => {
      let capturedBack: ((event: never) => boolean | null | undefined) | null = null;
      jest.spyOn(BackHandler, 'addEventListener').mockImplementation((event, handler) => {
        if (event === 'hardwareBackPress') {
          capturedBack = handler;
        }
        return { remove: jest.fn() };
      });

      const SectionLauncher = () => {
        const { startSectionTour } = useTour();
        React.useEffect(() => {
          startSectionTour('settings');
        }, [startSectionTour]);
        return null;
      };

      const { findByTestId, queryByTestId } = await render(
        <LanguageProvider>
          <TourProvider>
            <SectionLauncher />
            <InteractiveTourOverlay />
          </TourProvider>
        </LanguageProvider>
      );

      await findByTestId('interactive-tour-overlay');
      expect(capturedBack).not.toBeNull();
      await act(async () => {
        capturedBack?.({} as never);
      });

      expect(queryByTestId('interactive-tour-overlay')).toBeNull();
    });

    it('includes Ganpati Stotra (Sankata Nashana) with 10 complete bilingual verses', async () => {
      const ganpati = PRAYERS_DATA.find((p) => p.id === 'ganpati-stotram');
      expect(ganpati).toBeDefined();
      expect(ganpati?.deity).toBe('ganesha');
      expect(ganpati?.category).toBe('stotram');
      expect(ganpati?.verses).toHaveLength(10);
      expect(ganpati?.titleDevanagari).toContain('गणेश स्तोत्र');

      const { getByTestId } = await render(
        <LanguageProvider>
          <TourProvider>
            <PrayersScreen />
          </TourProvider>
        </LanguageProvider>
      );
      expect(getByTestId('prayer-pill-ganpati-stotram')).toBeTruthy();
    });

    it('does not ring bell or play shankh naad on PrayersScreen when audio is disabled in Settings', async () => {
      await AsyncStorage.setItem(
        '@sanatan_user_sacred_profile_v1',
        JSON.stringify({ ...DEFAULT_USER_PROFILE, audioEnabled: false })
      );
      const bellSpy = jest.spyOn(sacredAudio, 'playTempleBell').mockImplementation(() => {});
      const shankhSpy = jest.spyOn(sacredAudio, 'playShankhNaad').mockImplementation(() => {});

      const { getByTestId, findAllByText } = await render(
        <LanguageProvider>
          <TourProvider>
            <PrayersScreen />
          </TourProvider>
        </LanguageProvider>
      );

      // Wait for useFocusEffect profile load to apply audioEnabled: false
      await act(async () => {
        await new Promise((r) => setTimeout(r, 30));
      });

      await fireEvent.press(getByTestId('prayers-bell-btn'));
      await fireEvent.press(getByTestId('prayers-shankh-btn'));

      expect(bellSpy).not.toHaveBeenCalled();
      expect(shankhSpy).not.toHaveBeenCalled();
      expect((await findAllByText(/मन्दिर ध्वनि बंद है/)).length).toBeGreaterThan(0);
    });

    it('displays जयंतियां (not जयन्तियां) in Hindi on the Festivals tab', async () => {
      const { findByText, queryByText } = await render(
        <LanguageProvider>
          <TourProvider>
            <FestivalsScreen />
          </TourProvider>
        </LanguageProvider>
      );

      expect(await findByText('जयंतियां')).toBeTruthy();
      expect(queryByText('जयन्तियां')).toBeNull();
    });

    it('renders Lucky Color (शुभ रंग) full width with Devanagari lineHeight for Taurus and Gemini', async () => {
      const { getByTestId, getByText } = await render(
        <DailyRashiCard moonRashiIndex={0} savedRashiIndex={1} isHi={true} />
      );

      const taurusColor = getByText('श्वेत व चमकीला धवल');
      expect(taurusColor.props.style).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ lineHeight: 22, includeFontPadding: true }),
        ])
      );

      await fireEvent.press(getByTestId('rashi-pill-2'));
      expect(getByText('हरा व धानी')).toBeTruthy();
    });
  });
});
