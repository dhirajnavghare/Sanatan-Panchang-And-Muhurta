import {
  normalizeDegrees,
  toJulianDay,
  fromJulianDay,
  getDeltaT,
  getJulianCenturies,
  getNutationAndObliquity,
  getSunPosition,
  calculateSunTimes,
  getMoonAltitude,
  getTimezoneOffsetMinutes,
  calculateMoonTimes,
  getMoonIllumination,
} from '@/src/core/panchang/astronomy';
import { getAyanamsa } from '@/src/core/panchang/ayanamsa';
import { calculateMuhurtas, calculateChoghadiya } from '@/src/core/panchang/muhurta';
import { getMuhurtaCategoryMeta, MUHURTA_CATEGORIES } from '@/src/core/muhurta-finder/categories';
import { filterPrayers, getAllPrayers, getPrayerBySlug, getPrayerOfTheDay } from '@/src/core/prayers/query';
import { getDevatas } from '@/src/core/devatas/data';
import { generateIcsCalendar } from '@/src/core/calendar/ics-generator';
import { PRESET_CITIES } from '@/src/core/panchang/constants';

describe('Astronomy, Ayanamsa, Muhurta & Query Core Units', () => {
  describe('astronomy.ts primitives & boundary conditions', () => {
    it('normalizes positive, negative, and multi-turn angles cleanly', () => {
      expect(normalizeDegrees(0)).toBe(0);
      expect(normalizeDegrees(360)).toBe(0);
      expect(normalizeDegrees(725)).toBeCloseTo(5, 8);
      expect(normalizeDegrees(-90)).toBeCloseTo(270, 8);
      expect(normalizeDegrees(-450)).toBeCloseTo(270, 8);
    });

    it('round-trips Julian Day conversion accurately', () => {
      const sample = new Date('2026-11-08T12:00:00Z');
      const jd = toJulianDay(sample);
      expect(jd).toBeCloseTo(2461353.0, 5);
      expect(Math.abs(fromJulianDay(jd).getTime() - sample.getTime())).toBeLessThan(1);
    });

    it('computes Delta-T across all historical/modern polynomial epochs and fallback', () => {
      expect(getDeltaT(2026)).toBeGreaterThan(68);
      expect(getDeltaT(2026)).toBeLessThan(80);
      expect(getDeltaT(1995)).toBeGreaterThan(55);
      expect(getDeltaT(1995)).toBeLessThan(70);
      expect(getDeltaT(1975)).toBeCloseTo(45.45, 2);
      expect(getDeltaT(1950)).toBeCloseTo(29.07, 2);
      expect(getDeltaT(1930)).toBeCloseTo(24.13, 1);
      expect(getDeltaT(1910)).toBeCloseTo(10.39, 1);
      expect(getDeltaT(1850)).toBe(69.2);
      expect(getDeltaT(2100)).toBe(69.2);
    });

    it('computes Julian centuries and nutation/obliquity near J2000.0', () => {
      expect(getJulianCenturies(2451545.0)).toBe(0);
      const nut = getNutationAndObliquity(0);
      expect(nut.meanObliquityDeg).toBeCloseTo(23.43929, 4);
      expect(nut.trueObliquityDeg).toBeCloseTo(nut.meanObliquityDeg + nut.nutationInObliquityDeg, 8);
    });

    it('returns bounded Sun position coordinates', () => {
      const sun = getSunPosition(2461353.0);
      expect(sun.longitudeDeg).toBeGreaterThanOrEqual(0);
      expect(sun.longitudeDeg).toBeLessThan(360);
      expect(sun.distanceAU).toBeGreaterThan(0.98);
      expect(sun.distanceAU).toBeLessThan(1.02);
      expect(sun.declinationDeg).toBeGreaterThan(-24);
      expect(sun.declinationDeg).toBeLessThan(24);
    });

    it('applies horizon elevation dip only when useElevationDip is enabled', () => {
      const seaLevel = calculateSunTimes(2026, 6, 21, 34.1526, 77.5771, 3500, false);
      const highAlt = calculateSunTimes(2026, 6, 21, 34.1526, 77.5771, 3500, true);
      expect(highAlt.sunrise.getTime()).toBeLessThan(seaLevel.sunrise.getTime());
      expect(highAlt.sunset.getTime()).toBeGreaterThan(seaLevel.sunset.getTime());
    });

    it('does not crash or emit NaN at polar latitudes during solstice', () => {
      const polar = calculateSunTimes(2026, 6, 21, 78.22, 15.65, 0, false);
      expect(Number.isFinite(polar.sunrise.getTime())).toBe(true);
      expect(Number.isFinite(polar.sunset.getTime())).toBe(true);
      expect(Number.isFinite(polar.civilDawn.getTime())).toBe(true);
      expect(Number.isFinite(polar.nauticalDawn.getTime())).toBe(true);
      expect(Number.isFinite(polar.astronomicalDawn.getTime())).toBe(true);
    });

    it('handles valid, GMT, and invalid timezone identifiers in getTimezoneOffsetMinutes', () => {
      const summer = new Date('2026-07-01T12:00:00Z');
      expect(getTimezoneOffsetMinutes(summer, 'Asia/Kolkata')).toBe(330);
      expect(getTimezoneOffsetMinutes(summer, 'UTC')).toBe(0);
      expect(getTimezoneOffsetMinutes(summer, 'America/New_York')).toBe(-240);
      expect(getTimezoneOffsetMinutes(summer, 'Invalid/Zone')).toBe(0);
    });

    it('computes moon altitude and moonrise/moonset across DST transition days', () => {
      const jd = toJulianDay(new Date('2026-03-08T12:00:00Z'));
      const alt = getMoonAltitude(jd, 40.7128, -74.006);
      expect(alt).toBeGreaterThanOrEqual(-90);
      expect(alt).toBeLessThanOrEqual(90);

      // US DST spring-forward (23h day) & fall-back (25h day)
      const spring = calculateMoonTimes(2026, 3, 8, 40.7128, -74.006, 10, true, 'America/New_York');
      const fall = calculateMoonTimes(2026, 11, 1, 40.7128, -74.006, 10, false, 'America/New_York');
      expect(spring.moonrise === null || spring.moonrise instanceof Date).toBe(true);
      expect(spring.moonset === null || spring.moonset instanceof Date).toBe(true);
      expect(fall.moonrise === null || fall.moonrise instanceof Date).toBe(true);
      expect(fall.moonset === null || fall.moonset instanceof Date).toBe(true);
    });

    it('returns valid moon illumination fractions and phase names across a synodic month', () => {
      const phases = new Set<string>();
      const start = toJulianDay(new Date('2026-11-01T00:00:00Z'));
      for (let d = 0; d < 30; d++) {
        const info = getMoonIllumination(start + d);
        expect(info.fraction).toBeGreaterThanOrEqual(0);
        expect(info.fraction).toBeLessThanOrEqual(1);
        phases.add(info.phaseName);
      }
      expect(phases.size).toBeGreaterThanOrEqual(4);
    });
  });

  describe('ayanamsa.ts systems', () => {
    it('supports Lahiri, KP, Raman, TrueChitra, and Sayana', () => {
      const j2000 = 2451545.0;
      const lahiri = getAyanamsa(j2000, 'Lahiri');
      expect(lahiri).toBeCloseTo(23.85307, 4);
      expect(getAyanamsa(j2000, 'Sayana')).toBe(0);
      expect(getAyanamsa(j2000, 'KP')).toBeCloseTo(lahiri - 0.098333, 5);
      expect(getAyanamsa(j2000, 'Raman')).toBeCloseTo(22.463, 3);
      expect(getAyanamsa(j2000, 'TrueChitra')).toBeCloseTo(23.8414, 4);
    });
  });

  describe('muhurta.ts calculations & Choghadiya isCurrent flags', () => {
    const sunrise = new Date('2026-11-04T01:10:00Z');
    const sunset = new Date('2026-11-04T12:15:00Z');
    const nextSunrise = new Date('2026-11-05T01:11:00Z');

    it('omits Abhijit Muhurta on Wednesday (dayOfWeek = 3) and includes it on other days', () => {
      const wed = calculateMuhurtas(sunrise, sunset, nextSunrise, 3, 5, sunrise, nextSunrise);
      const thu = calculateMuhurtas(sunrise, sunset, nextSunrise, 4, 5, sunrise, nextSunrise);
      expect(wed.abhijitMuhurta).toBeNull();
      expect(thu.abhijitMuhurta).not.toBeNull();
      expect(wed.durMuhurtas.length).toBeGreaterThan(0);
      expect(wed.varjyam).not.toBeNull();
      expect(wed.amritKaal).not.toBeNull();
    });

    it('skips Varjyam/Amrit Kaal when nakshatra span is zero or omitted', () => {
      const res = calculateMuhurtas(sunrise, sunset, nextSunrise, 1, 0, sunrise, sunrise);
      expect(res.varjyam).toBeNull();
      expect(res.amritKaal).toBeNull();
    });

    it('marks exactly one current Choghadiya for daytime and nighttime timestamps', () => {
      const midDay = new Date(sunrise.getTime() + (sunset.getTime() - sunrise.getTime()) / 2);
      const dayChog = calculateChoghadiya(sunrise, sunset, nextSunrise, 3, midDay);
      expect(dayChog.day.filter((c) => c.isCurrent)).toHaveLength(1);
      expect(dayChog.night.filter((c) => c.isCurrent)).toHaveLength(0);

      const midNight = new Date(sunset.getTime() + (nextSunrise.getTime() - sunset.getTime()) / 2);
      const nightChog = calculateChoghadiya(sunrise, sunset, nextSunrise, 3, midNight);
      expect(nightChog.day.filter((c) => c.isCurrent)).toHaveLength(0);
      expect(nightChog.night.filter((c) => c.isCurrent)).toHaveLength(1);

      const stringTimeChog = calculateChoghadiya(
        sunrise,
        sunset,
        nextSunrise,
        3,
        midDay.toISOString() as unknown as Date
      );
      expect(stringTimeChog.day.filter((c) => c.isCurrent)).toHaveLength(1);
    });
  });

  describe('categories.ts, prayers/query.ts, devatas/data.ts & ics-generator.ts edge cases', () => {
    it('resolves Muhurta category meta and falls back to first category for unknown id', () => {
      expect(getMuhurtaCategoryMeta('vivaha').id).toBe('vivaha');
      expect(getMuhurtaCategoryMeta('unknown' as any).id).toBe(MUHURTA_CATEGORIES[0].id);
    });

    it('filters prayers by deity, category, and search query, and resolves all 7 days', () => {
      expect(getAllPrayers().length).toBeGreaterThanOrEqual(8);
      expect(getPrayerBySlug('ganpati-stotram')).toBeDefined();

      const shiva = filterPrayers({ deity: 'shiva' });
      expect(shiva.total).toBeGreaterThan(0);
      expect(shiva.prayers.every((p) => p.deity === 'shiva')).toBe(true);

      const stotras = filterPrayers({ category: 'stotram' });
      expect(stotras.total).toBeGreaterThan(0);
      expect(stotras.prayers.every((p) => p.category === 'stotram')).toBe(true);

      const search = filterPrayers({ searchQuery: 'संकटनाशन' });
      expect(search.total).toBeGreaterThanOrEqual(1);

      for (let day = 0; day <= 6; day++) {
        expect(getPrayerOfTheDay(day).id).toBeTruthy();
      }
      expect(getPrayerOfTheDay(99).id).toBeTruthy();
    });

    it('finds deities using Hindi tatvaHi and mantra titleHi/meaningHi search terms', () => {
      const byTatvaHi = getDevatas({ searchQuery: 'निराकार परब्रह्म' });
      expect(byTatvaHi.deities.some((d) => d.id === 'shiva')).toBe(true);

      const byMantraTitleHi = getDevatas({ searchQuery: 'महामृत्युञ्जय मन्त्र' });
      expect(byMantraTitleHi.deities.some((d) => d.id === 'shiva')).toBe(true);

      const byMantraMeaningHi = getDevatas({ searchQuery: 'शेषशय्या पर विराजमान' });
      expect(byMantraMeaningHi.deities.some((d) => d.id === 'vishnu')).toBe(true);
    });

    it('skips invalid ICS dates, deduplicates colliding UIDs, and works without global TextEncoder', () => {
      const originalEncoder = globalThis.TextEncoder;
      (globalThis as any).TextEncoder = undefined;
      try {
        const ics = generateIcsCalendar(
          [
            {
              id: 'dup-event',
              name: 'Event 1',
              nameDevanagari: 'उत्सव १',
              date: '2026-11-08',
              category: 'Major',
              dayOfWeek: 'Sunday',
              dayOfWeekDevanagari: 'रविवार',
              masaName: 'Kartika',
              masaNameDevanagari: 'कार्तिक',
              tithiName: 'Amavasya',
              tithiNameDevanagari: 'अमावस्या',
              daysRemaining: 0,
              significance: 'Test festival 1',
              rituals: [],
            } as any,
            {
              id: 'dup-event',
              name: 'Event 2',
              nameDevanagari: 'उत्सव २',
              date: '2026-11-08',
              category: 'Major',
              dayOfWeek: 'Sunday',
              dayOfWeekDevanagari: 'रविवार',
              masaName: 'Kartika',
              masaNameDevanagari: 'कार्तिक',
              tithiName: 'Amavasya',
              tithiNameDevanagari: 'अमावस्या',
              daysRemaining: 0,
              significance: 'Test festival 2',
              rituals: [],
            } as any,
            {
              id: 'invalid-date',
              name: 'Broken Event',
              nameDevanagari: 'अवैध',
              date: '2026-02-31',
              category: 'Major',
              dayOfWeek: 'Sunday',
              dayOfWeekDevanagari: 'रविवार',
              masaName: 'Phalguna',
              masaNameDevanagari: 'फाल्गुन',
              tithiName: 'Pratipada',
              tithiNameDevanagari: 'प्रतिपदा',
              daysRemaining: 0,
              significance: '',
              rituals: [],
            } as any,
          ],
          PRESET_CITIES[0],
          { language: 'hi' }
        );
        expect(ics).toContain('उत्सव १');
        expect(ics).not.toContain('Broken Event');
        expect(ics).not.toContain('अवैध');
        expect(ics).toContain('sanatan-dup-event-2@sanatan.cc');
      } finally {
        (globalThis as any).TextEncoder = originalEncoder;
      }
    });
  });
});
