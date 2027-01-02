import React from 'react';
import { Text, PixelRatio, Dimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen, fireEvent, cleanup, waitFor, act } from '@testing-library/react-native';
import { LanguageProvider, useLanguage } from '@/src/core/i18n/LanguageContext';
import { TRANSLATIONS } from '@/src/core/i18n/translations';
import {
  cleanAyudha,
  cleanBilingualTitle,
  cleanFestivalName,
  cleanIndianLocation,
  cleanTempleName,
  cleanTempleSignificance,
  cleanTraditionName,
  formatMuhurtaPrecaution,
  formatMuhurtaReason,
} from '@/src/core/i18n/formatters';
import { calculatePanchang, PRESET_CITIES } from '@/src/core/panchang';
import { getFestivalTimeline } from '@/src/core/festivals/timeline';
import { generateGoogleCalendarUrl, generateIcsCalendar } from '@/src/core/calendar/ics-generator';
import { MUHURTA_CATEGORIES } from '@/src/core/muhurta-finder/categories';
import { findMuhurtas } from '@/src/core/muhurta-finder/calculator';
import { TEMPLES_DATABASE } from '@/src/core/temples/data';
import { DEITIES_DATABASE } from '@/src/core/devatas/data';
import { VRAT_KATHAS_DATABASE } from '@/src/core/vrat-katha/data';
import { DailyPanchangCardModal } from '@/src/components/DailyPanchangCardModal';
import { DailyRashiCard } from '@/src/components/DailyRashiCard';
import { MonthlyCalendarGrid } from '@/src/components/MonthlyCalendarGrid';
import { VratHeroCard } from '@/src/components/VratHeroCard';
import { LoadingIndicator } from '@/components/LoadingIndicator';
import { ModalHeader } from '@/src/components/ui/ModalHeader';
import { SACRED_DAILY_VERSES, WEEKDAY_DEVATAS } from '@/src/services/dinacharya';
import { generateWhatsAppPanchangShare } from '@/src/services/dayplanner';
import { calculateEkadashiParana } from '@/src/services/vratParana';
import { getTodayVratGuidance } from '@/src/services/vratGuidelines';
import { displayGotraName, displayIshtaDevataName, displayProfileName } from '@/src/utils/theme';
import { TourProvider } from '@/src/services/appTourContext';
import PanchangScreen from '@/app/(tabs)/index';
import SettingsScreen from '@/app/(tabs)/settings';
import MoreScreen from '@/app/(tabs)/more';
import PrayersScreen from '@/app/(tabs)/prayers';
import MuhurtaScreen from '@/app/(tabs)/muhurta';
import CommunityScreen from '@/app/(tabs)/community';
import { ProjectApiError, fetchPublicChangelog, fetchPublicContributors } from '@/src/services/projectApi';
import * as Sharing from 'expo-sharing';

jest.mock('@/src/services/projectApi', () => {
  const actual = jest.requireActual('@/src/services/projectApi');
  return {
    ...actual,
    fetchPublicChangelog: jest.fn(),
    fetchPublicContributors: jest.fn(),
  };
});

const HAS_DEVANAGARI = /[\u0900-\u097F]/;
const HAS_ASCII_WORDS = /\b[A-Za-z]{4,}\b/;

describe('Complete Localization & Regional Correctness Audit Suite', () => {
  const ujjain = PRESET_CITIES[0];
  const newYork = PRESET_CITIES.find((c) => c.timezone === 'America/New_York')!;

  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
    (fetchPublicChangelog as jest.Mock).mockResolvedValue({ success: true, releases_count: 0, changelog: [] });
    (fetchPublicContributors as jest.Mock).mockResolvedValue({ success: true, total_contributors: 0, contributors: [] });
  });

  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
  });

  describe('1. Translation Resource Key Parity & Fallback Policy', () => {
    it('maintains 100% key parity and non-empty strings across English and Hindi dictionaries', () => {
      const enKeys = Object.keys(TRANSLATIONS.en).sort();
      const hiKeys = Object.keys(TRANSLATIONS.hi).sort();
      expect(enKeys).toEqual(hiKeys);

      for (const k of enKeys as (keyof typeof TRANSLATIONS.en)[]) {
        expect(TRANSLATIONS.en[k].trim().length).toBeGreaterThan(0);
        expect(TRANSLATIONS.hi[k].trim().length).toBeGreaterThan(0);
        expect(TRANSLATIONS.en[k]).not.toMatch(HAS_DEVANAGARI);
        expect(TRANSLATIONS.hi[k]).toMatch(HAS_DEVANAGARI);
      }
    });

    it('gracefully falls back instead of crashing on unknown keys or missing LanguageProvider', async () => {
      const Probe = () => {
        const { language, t } = useLanguage();
        return (
          <>
            <Text testID="probe-lang">{language}</Text>
            <Text testID="probe-valid">{t('close')}</Text>
            <Text testID="probe-missing">{t('nonExistentKey' as any)}</Text>
          </>
        );
      };

      await render(
        <LanguageProvider>
          <Probe />
        </LanguageProvider>
      );
      expect(screen.getByTestId('probe-lang').props.children).toBe('hi');
      expect(screen.getByTestId('probe-valid').props.children).toBe('बंद करें');
      expect(screen.getByTestId('probe-missing').props.children).toBe('nonExistentKey');
    });
  });

  describe('2. Content Datasets Bidirectional Script Purity (Festivals, Vrat Katha, Deities, Muhurta, Temples)', () => {
    it('localizes all Muhurta categories, reasons, and precautions cleanly for Hindi & English', () => {
      for (const cat of MUHURTA_CATEGORIES) {
        expect(cat.titleDevanagari).toMatch(HAS_DEVANAGARI);
        expect(cat.descriptionHi).toMatch(HAS_DEVANAGARI);
        expect(cat.traditionalReferenceHi).toMatch(HAS_DEVANAGARI);
        expect(cat.description).not.toMatch(HAS_DEVANAGARI);
        expect(cat.traditionalReference).not.toMatch(HAS_DEVANAGARI);

        const evals = findMuhurtas(
          { category: cat.id, daysCount: 30, minimumSuitability: 'All' },
          ujjain,
          '2026-11-10'
        );
        for (const ev of evals) {
          for (const r of ev.reasons) {
            const hiR = formatMuhurtaReason(r, true);
            const enR = formatMuhurtaReason(r, false);
            expect(hiR).toMatch(HAS_DEVANAGARI);
            expect(hiR).not.toMatch(HAS_ASCII_WORDS);
            expect(enR).not.toMatch(HAS_DEVANAGARI);
          }
          for (const p of ev.precautions) {
            const hiP = formatMuhurtaPrecaution(p, true);
            const enP = formatMuhurtaPrecaution(p, false);
            expect(hiP).toMatch(HAS_DEVANAGARI);
            expect(enP).not.toMatch(HAS_DEVANAGARI);
          }
        }
      }
    });

    it('provides complete English and Hindi records across all Vrat Kathas and Deities', () => {
      for (const v of VRAT_KATHAS_DATABASE) {
        expect(v.significanceHi).toMatch(HAS_DEVANAGARI);
        expect(v.frequencyHi).toMatch(HAS_DEVANAGARI);
        expect(v.pujaVidhiStepsEn?.length).toBeGreaterThan(0);
        expect(v.paranaTimingGuidanceEn).toBeTruthy();
        expect(v.sacredKathaTextEn).toBeTruthy();
        expect(v.pujaVidhiStepsEn?.join(' ')).not.toMatch(HAS_DEVANAGARI);
        expect(v.paranaTimingGuidanceEn).not.toMatch(HAS_DEVANAGARI);
        expect(v.sacredKathaTextEn).not.toMatch(HAS_DEVANAGARI);
      }

      for (const d of DEITIES_DATABASE) {
        expect(cleanTraditionName(d.tradition, true)).toMatch(HAS_DEVANAGARI);
        expect(d.tatvaHi).toMatch(HAS_DEVANAGARI);
        expect(d.sacredDayHi).toMatch(HAS_DEVANAGARI);
        expect(cleanBilingualTitle(d.consort, true)).not.toMatch(HAS_ASCII_WORDS);
        expect(cleanBilingualTitle(d.consort, false)).not.toMatch(HAS_DEVANAGARI);
        for (const a of d.ayudhas || []) {
          expect(cleanAyudha(a, true)).toMatch(HAS_DEVANAGARI);
          expect(cleanAyudha(a, false)).not.toMatch(HAS_DEVANAGARI);
        }
        for (const m of d.keyMantras) {
          expect(m.titleHi).toMatch(HAS_DEVANAGARI);
          expect(m.meaningHi).toMatch(HAS_DEVANAGARI);
        }
        for (const t of d.majorTemples) {
          expect(cleanTempleName(t.name, true)).toMatch(HAS_DEVANAGARI);
        }
      }

      for (const temple of TEMPLES_DATABASE) {
        expect(cleanIndianLocation(temple.location.state, true)).toMatch(HAS_DEVANAGARI);
        expect(cleanTempleSignificance(temple.significance, true)).toMatch(HAS_DEVANAGARI);
      }
    });

    it('localizes all yearly Festivals & ICS/Google Calendar exports without तिथी typo', () => {
      const timeline = getFestivalTimeline({ year: 2026, anchorDate: '2026-11-10' }, ujjain);
      expect(timeline.festivals.length).toBeGreaterThan(20);

      for (const f of timeline.festivals) {
        expect(f.nameDevanagari).toMatch(HAS_DEVANAGARI);
        expect(cleanFestivalName(f.name, true)).toMatch(HAS_DEVANAGARI);
        expect(cleanFestivalName(f.name, false)).not.toMatch(HAS_DEVANAGARI);
        expect(f.significanceHi).toMatch(HAS_DEVANAGARI);
        expect(f.pujaMuhurtaHi).toMatch(HAS_DEVANAGARI);
        expect(f.ritualsHi?.length).toBeGreaterThan(0);
        expect(f.significance).not.toMatch(HAS_DEVANAGARI);
      }

      const hiIcs = generateIcsCalendar(timeline.festivals.slice(0, 8), ujjain, { language: 'hi' });
      expect(hiIcs).toContain('तिथि:');
      expect(hiIcs).not.toContain('तिथी:');
      expect(hiIcs).not.toContain('Significance:');

      const enIcs = generateIcsCalendar(timeline.festivals.slice(0, 8), ujjain, { language: 'en' });
      expect(enIcs).toContain('Tithi:');
      expect(enIcs).not.toMatch(HAS_DEVANAGARI);

      const hiUrl = generateGoogleCalendarUrl(timeline.festivals[0], ujjain, 'hi');
      expect(decodeURIComponent(hiUrl)).toContain('तिथि:');
      expect(decodeURIComponent(hiUrl)).not.toContain('तिथी:');
    });
  });

  describe('3. Share Cards, Timezone Civil Boundaries & Date/Time Formatters', () => {
    it('renders and shares DailyPanchangCardModal purely in English when isHi=false and in Hindi when isHi=true', async () => {
      const panchang = calculatePanchang(new Date('2026-11-10T12:00:00Z'), ujjain);
      const sharingSpy = jest.spyOn(Sharing, 'shareAsync').mockResolvedValue(undefined);

      const dcEn = await render(
        <LanguageProvider>
          <DailyPanchangCardModal
            visible={true}
            onClose={jest.fn()}
            panchang={panchang}
            cityName={ujjain.name}
            devataInfo={WEEKDAY_DEVATAS[2]}
            verse={SACRED_DAILY_VERSES[0]}
            userName="साधक"
            timezone={ujjain.timezone}
            isHi={false}
          />
        </LanguageProvider>
      );

      expect(screen.getByText('Daily Panchang Share Card')).toBeTruthy();
      expect(screen.getByText('Share Card on WhatsApp')).toBeTruthy();
      expect(screen.getByText('Presiding Deity of the Day')).toBeTruthy();
      expect(screen.getByText('Close')).toBeTruthy();
      expect(screen.queryByText('दैनिक पञ्चाङ्ग शेयर कार्ड')).toBeNull();
      expect(screen.queryByText('बन्द करें')).toBeNull();

      await act(async () => {
        fireEvent.press(screen.getByTestId('share-card-btn'));
      });
      expect(sharingSpy).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ dialogTitle: "Share Today's Panchang on WhatsApp" })
      );
      await dcEn.unmount();

      const dcHi = await render(
        <LanguageProvider>
          <DailyPanchangCardModal
            visible={true}
            onClose={jest.fn()}
            panchang={panchang}
            cityName={ujjain.name}
            devataInfo={WEEKDAY_DEVATAS[2]}
            verse={SACRED_DAILY_VERSES[0]}
            userName="साधक"
            timezone={ujjain.timezone}
            isHi={true}
          />
        </LanguageProvider>
      );
      expect(dcHi.getByText('दैनिक पञ्चाङ्ग शेयर कार्ड')).toBeTruthy();
      expect(dcHi.queryByText('Daily Panchang Share Card')).toBeNull();
      await act(async () => {
        fireEvent.press(dcHi.getByTestId('share-card-btn'));
      });
      const hiDialogTitle = (sharingSpy.mock.calls[1]?.[1] as { dialogTitle?: string } | undefined)?.dialogTitle || '';
      expect(hiDialogTitle).toMatch(HAS_DEVANAGARI);
      expect(hiDialogTitle).not.toMatch(/Share Today/i);
      await dcHi.unmount();
    });

    it('formats weekday and date accurately across different regional timezones near midnight UTC', () => {
      // 2026-11-11T04:00:00Z = Nov 10, 23:00 EST (Tuesday) in NY vs Nov 11, 09:30 IST (Wednesday) in India
      const boundaryDate = new Date('2026-11-11T04:00:00Z');
      const nyPanchang = calculatePanchang(boundaryDate, newYork);
      const istPanchang = calculatePanchang(boundaryDate, ujjain);

      const nyShareEn = generateWhatsAppPanchangShare(nyPanchang, boundaryDate, newYork.name, newYork.timezone, false);
      const istShareEn = generateWhatsAppPanchangShare(istPanchang, boundaryDate, ujjain.name, ujjain.timezone, false);
      expect(nyShareEn).toContain('Tuesday');
      expect(istShareEn).toContain('Wednesday');

      const nyShareHi = generateWhatsAppPanchangShare(nyPanchang, boundaryDate, newYork.name, newYork.timezone, true);
      const istShareHi = generateWhatsAppPanchangShare(istPanchang, boundaryDate, ujjain.name, ujjain.timezone, true);
      expect(nyShareHi).toContain('मंगलवार');
      expect(istShareHi).toContain('बुधवार');

      // Ekadashi Parana formats in location timezone (America/New_York ~06:38 AM EST, not OS TZ ~05:08 PM IST)
      const dwadashiPanchang = {
        ...nyPanchang,
        tithi: {
          ...nyPanchang.tithi,
          current: {
            ...nyPanchang.tithi.current,
            index: 12,
            pakshaIndex: 12,
            paksha: 'Shukla' as const,
            pakshaDevanagari: 'शुक्ल',
            name: 'Dwadashi',
            nameDevanagari: 'द्वादशी',
          },
          endTime: new Date(nyPanchang.sunTimes.sunrise.getTime() + 18 * 3600 * 1000),
        },
      };
      const paranaNy = calculateEkadashiParana(dwadashiPanchang, newYork, boundaryDate);
      const wrongTzParana = calculateEkadashiParana(dwadashiPanchang, ujjain, boundaryDate);
      expect(paranaNy?.startTimeFormatted).toMatch(/^0[5-7]:\d\d\s?(AM|am)$/i);
      expect(paranaNy?.startTimeFormatted).not.toBe(wrongTzParana?.startTimeFormatted);
    });

    it('exposes bilingual Sankashti countdown in VratGuidelines and renders cleanly in English VratHeroCard', async () => {
      jest.useFakeTimers();
      try {
        jest.setSystemTime(new Date('2026-11-20T15:00:00Z'));
        const basePanchang = calculatePanchang(new Date('2026-11-20T12:00:00Z'), ujjain);
        const sankashti = {
          ...basePanchang,
          tithi: {
            ...basePanchang.tithi,
            current: {
              ...basePanchang.tithi.current,
              index: 19,
              pakshaIndex: 4,
              paksha: 'Krishna' as const,
              pakshaDevanagari: 'कृष्ण',
              name: 'Chaturthi',
              nameDevanagari: 'चतुर्थी',
            },
          },
          moonTimes: {
            ...basePanchang.moonTimes,
            moonrise: new Date('2026-11-20T21:18:00Z'),
          },
        };

        const guidance = getTodayVratGuidance(sankashti, new Date('2026-11-20T15:00:00Z'), 'Asia/Kolkata');
        expect(guidance?.moonriseCountdownEn).toContain('Moonrise in');
        expect(guidance?.moonriseCountdownHi).toContain('चन्द्र दर्शन');

        const heroEn = await render(<VratHeroCard vrat={guidance!} isHi={false} />);
        expect(screen.getByText(/Moonrise in/)).toBeTruthy();
        expect(screen.queryByText(/चन्द्र दर्शन/)).toBeNull();
        await heroEn.unmount();

        // Post-moonrise & invalid timezone fallback
        jest.setSystemTime(new Date('2026-11-20T22:00:00Z'));
        const afterMoonrise = getTodayVratGuidance(sankashti, new Date('2026-11-20T22:00:00Z'), 'Invalid/Timezone');
        expect(afterMoonrise?.hasMoonRisen).toBe(true);
        expect(afterMoonrise?.moonriseCountdownEn).toContain('Moon has risen');
        expect(afterMoonrise?.moonriseCountdownHi).toContain('चन्द्रोदय हो चुका है');
      } finally {
        jest.useRealTimers();
      }
    });
  });

  describe('4. Language Switching Persistence, Shared UI Accessibility, API Errors & Large Font Scaling', () => {
    it('switches Hindi -> English, persists preference across remount, and preserves user profile/planner data', async () => {
      await AsyncStorage.setItem(
        '@sanatan_user_sacred_profile_v1',
        JSON.stringify({ name: 'साधक', gotra: 'कश्यप', ishtaDevata: 'Lord Shiva / Mahadeva' })
      );
      await AsyncStorage.setItem(
        '@sanatan_day_plans_v1_2026-11-10',
        JSON.stringify({ brahma: { todos: [{ id: 't1', text: 'गायत्री जप', completed: false }] } })
      );

      const Harness = () => (
        <LanguageProvider>
          <TourProvider>
            <SettingsScreen />
          </TourProvider>
        </LanguageProvider>
      );

      const firstRender = await render(<Harness />);
      await waitFor(() => expect(screen.getByText('⚙️ ऍप सेटिंग्स एवं प्राथमिकताएं')).toBeTruthy());
      await act(async () => {
        await new Promise((r) => setTimeout(r, 60));
      });

      await act(async () => {
        fireEvent.press(screen.getByTestId('lang-toggle-en'));
      });

      await waitFor(() => expect(screen.getByText('⚙️ App Preferences & System')).toBeTruthy());
      expect(screen.getByText('Gotra: Kashyapa • Lord Shiva / Mahadeva')).toBeTruthy();
      expect(await AsyncStorage.getItem('sanatan_language')).toBe('en');

      // User data untouched
      expect(await AsyncStorage.getItem('@sanatan_day_plans_v1_2026-11-10')).toContain('गायत्री जप');

      // Simulated cold restart
      await firstRender.unmount();
      const secondRender = await render(<Harness />);
      await waitFor(() => expect(screen.getByText('⚙️ App Preferences & System')).toBeTruthy());
      await act(async () => {
        await new Promise((r) => setTimeout(r, 60));
      });
      await secondRender.unmount();
    });

    it('localizes LoadingIndicator, ModalHeader, and Community API errors', async () => {
      const uiView = await render(
        <LanguageProvider>
          <LoadingIndicator />
          <ModalHeader title="Test" onClose={jest.fn()} closeTestID="mh-close" />
        </LanguageProvider>
      );
      expect(uiView.getByLabelText('लोड हो रहा है')).toBeTruthy();
      expect(uiView.getByLabelText('बंद करें')).toBeTruthy();
      await uiView.unmount();

      // Community HTTP_ERROR translated to Hindi
      (fetchPublicChangelog as jest.Mock).mockRejectedValue(
        new ProjectApiError('Failed to load changelog (500): Server error', 'HTTP_ERROR', 500)
      );
      const commView = await render(
        <LanguageProvider>
          <TourProvider>
            <CommunityScreen />
          </TourProvider>
        </LanguageProvider>
      );
      await waitFor(() => expect(commView.getByTestId('changelog-error-card')).toBeTruthy());
      await act(async () => {
        await new Promise((r) => setTimeout(r, 40));
      });
      expect(commView.getByText(/सर्वर त्रुटि \(500\)/)).toBeTruthy();
      expect(commView.queryByText(/Server error/)).toBeNull();
      await commView.unmount();
    });

    it('localizes MonthlyCalendarGrid festival accessibility label in Hindi vs English', async () => {
      const diwaliDate = new Date('2026-11-08T12:00:00Z');
      const select = jest.fn();

      const hiCal = await render(
        <MonthlyCalendarGrid currentDate={diwaliDate} onSelectDate={select} location={ujjain} isHi={true} />
      );
      const cell8Hi = hiCal.getByTestId('calendar-cell-8');
      expect(cell8Hi.props.accessibilityLabel).toMatch(HAS_DEVANAGARI);
      expect(cell8Hi.props.accessibilityLabel).not.toMatch(/Diwali/);
      await hiCal.unmount();

      const enCal = await render(
        <MonthlyCalendarGrid currentDate={diwaliDate} onSelectDate={select} location={ujjain} isHi={false} />
      );
      const cell8En = enCal.getByTestId('calendar-cell-8');
      expect(cell8En.props.accessibilityLabel).not.toMatch(HAS_DEVANAGARI);
      await enCal.unmount();
    });

    it('localizes DailyRashiCard dates across timezones and renders compact 320px at 1.5x fontScale cleanly in EN & HI', async () => {
      const boundaryDate = new Date('2026-11-11T04:00:00Z');
      const nyRashiEn = await render(
        <LanguageProvider>
          <DailyRashiCard
            moonRashiIndex={0}
            savedRashiIndex={0}
            referenceDate={boundaryDate}
            timezone={newYork.timezone}
            isHi={false}
          />
        </LanguageProvider>
      );
      expect(nyRashiEn.getByText(/Nov 10/)).toBeTruthy();
      await nyRashiEn.unmount();

      const istRashiHi = await render(
        <LanguageProvider>
          <DailyRashiCard
            moonRashiIndex={0}
            savedRashiIndex={0}
            referenceDate={boundaryDate}
            timezone={ujjain.timezone}
            isHi={true}
          />
        </LanguageProvider>
      );
      expect(istRashiHi.getByText(/11 नवम्बर/)).toBeTruthy();
      await istRashiHi.unmount();

      expect(displayProfileName('साधक', false)).toBe('Sadhak');
      expect(displayGotraName('Kashyapa (कश्यप)', true)).toBe('कश्यप');
      expect(displayGotraName('कश्यप', false)).toBe('Kashyapa');
      expect(displayIshtaDevataName('भगवान शिव / महादेव', false)).toBe('Lord Shiva / Mahadeva');

      jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(1.5);
      jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 320, height: 640, scale: 2, fontScale: 1.5 });
      await AsyncStorage.setItem('sanatan_language', 'en');

      for (const Comp of [PanchangScreen, MuhurtaScreen, PrayersScreen, MoreScreen]) {
        const view = await render(
          <LanguageProvider>
            <TourProvider>
              <Comp />
            </TourProvider>
          </LanguageProvider>
        );
        await act(async () => {
          await new Promise((r) => setTimeout(r, 60));
        });
        expect(view.toJSON()).toBeTruthy();
        await view.unmount();
      }
    });
  });
});
