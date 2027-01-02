import {
  FESTIVAL_METADATA_MAP,
  getFestivalTimeline,
  RITU_DATA,
} from '../src/core/festivals';
import {
  getFestivalTimelineAsync,
  hasFestivalYearCached,
} from '../src/core/festivals/timeline';
import { generateIcsCalendar } from '../src/core/calendar/ics-generator';
import { calculateUpcomingFestivals } from '../src/core/panchang/festivals';
import { PRESET_CITIES } from '../src/core/panchang';

describe('Festivals, Vrats & iCalendar Engine Tests', () => {
  const ujjain = PRESET_CITIES[0];

  describe('Festival Metadata Knowledge Base', () => {
    it('should have extensive metadata for major Hindu festivals', () => {
      const keys = Object.keys(FESTIVAL_METADATA_MAP);
      expect(keys.length).toBeGreaterThanOrEqual(10);

      // Verify known festivals in metadata map
      const foundMakar = Object.keys(FESTIVAL_METADATA_MAP).find((k) => k.includes('Makar Sankranti'));
      expect(foundMakar).toBeDefined();

      if (foundMakar) {
        const meta = FESTIVAL_METADATA_MAP[foundMakar];
        expect(meta.nameDevanagari).toBeDefined();
        expect(meta.deity).toBeDefined();
        expect(meta.significance).toBeDefined();
        expect(meta.rituals.length).toBeGreaterThan(0);
      }
    });

    it('should provide authentic 6 Ritus mapped across the year', () => {
      expect(Object.keys(RITU_DATA).length).toBe(12);
      expect(RITU_DATA[0].nameDevanagari).toContain('वसन्त');
    });
  });

  describe('Festival Timeline & Upcoming Vrats', () => {
    it('should calculate upcoming festivals for a 30-day window', () => {
      const startDate = new Date('2026-11-10T00:00:00Z');
      const upcoming = calculateUpcomingFestivals(startDate, ujjain, 30);

      expect(Array.isArray(upcoming)).toBe(true);
      expect(upcoming.length).toBeGreaterThan(0);

      for (const item of upcoming) {
        expect(item.date).toBeInstanceOf(Date);
        expect(item.daysRemaining).toBeGreaterThanOrEqual(0);
        expect(Array.isArray(item.festivals)).toBe(true);
        for (const fest of item.festivals) {
          expect(typeof fest.name).toBe('string');
          expect(typeof fest.nameDevanagari).toBe('string');
        }
      }
    });

    it('should generate timeline items with category filtering', () => {
      const timeline = getFestivalTimeline({ year: 2026, category: 'all' }, ujjain);

      expect(timeline).toBeDefined();
      expect(Array.isArray(timeline.festivals)).toBe(true);
      expect(timeline.totalCount).toBe(timeline.festivals.length);

      const vratOnly = getFestivalTimeline({ year: 2026, category: 'vrat', month: 1 }, ujjain);
      expect(vratOnly.festivals.every((f) => f.category === 'Vrat')).toBe(true);

      const ekadashiOnly = getFestivalTimeline(
        { year: 2026, category: 'ekadashi', searchQuery: 'ekadashi' },
        ujjain
      );
      expect(ekadashiOnly.festivals.every((f) => f.name.toLowerCase().includes('ekadashi'))).toBe(true);

      const sankrantiOnly = getFestivalTimeline({ year: 2026, category: 'sankranti' }, ujjain);
      expect(sankrantiOnly.festivals.length).toBeGreaterThan(0);

      const jayantiOnly = getFestivalTimeline({ year: 2026, category: 'jayanti' }, ujjain);
      expect(jayantiOnly.festivals.length).toBeGreaterThan(0);

      const festOnly = getFestivalTimeline({ year: 2026, category: 'festival' }, ujjain);
      expect(festOnly.festivals.every((f) => f.category === 'Festival')).toBe(true);
    });

    it('should warm year cache chunked asynchronously with exact sync parity and clean cancellation', async () => {
      expect(hasFestivalYearCached(2028, ujjain)).toBe(false);
      const cancelled = await getFestivalTimelineAsync(
        { year: 2029, category: 'all' },
        ujjain,
        () => true
      );
      expect(cancelled).toBeNull();
      expect(hasFestivalYearCached(2029, ujjain)).toBe(false);

      const asyncTimeline = await getFestivalTimelineAsync(
        { year: 2028, category: 'major', anchorDate: '2028-06-01' },
        ujjain
      );
      expect(asyncTimeline).not.toBeNull();
      expect(hasFestivalYearCached(2028, ujjain)).toBe(true);

      const syncTimeline = getFestivalTimeline(
        { year: 2028, category: 'major', anchorDate: '2028-06-01' },
        ujjain
      );
      expect(asyncTimeline!.festivals).toEqual(syncTimeline.festivals);
      expect(asyncTimeline!.totalCount).toBe(syncTimeline.totalCount);
    }, 15000);
  });

  describe('RFC 5545 iCalendar (.ics) Generator', () => {
    it('should generate standard compliant iCalendar formatted string', () => {
      const timeline = getFestivalTimeline({ year: 2026, category: 'all' }, ujjain);
      const icsString = generateIcsCalendar(timeline.festivals.slice(0, 3), ujjain, {
        title: 'Sanatan Hindu Calendar',
        language: 'hi',
      });

      expect(typeof icsString).toBe('string');
      expect(icsString).toContain('BEGIN:VCALENDAR');
      expect(icsString).toContain('VERSION:2.0');
      expect(icsString).toContain('PRODID:-//sanatan.cc//Vedic Ephemeris & Festivals//EN');
      expect(icsString).toContain('END:VCALENDAR');
    });
  });
});
