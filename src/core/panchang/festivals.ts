import {
  calculateSunTimes,
  toJulianDay,
} from './astronomy';
import {
  getElongation,
  getSunSiderealLongitude,
  findNewMoon,
} from './panchang-calc';
import {
  EKADASHI_NAMES_SHUKLA,
  EKADASHI_NAMES_KRISHNA,
  RASHI_NAMES,
} from './constants';
import { FestivalEvent, UpcomingFestival, GeoLocation } from './types';

export interface RawFestivalRule {
  monthIdx: number | null; // Amanta month: 0=Chaitra, 1=Vaishakha, ..., 11=Phalguna, null = every month
  paksha: 'S' | 'K';
  tithi: number; // 1 to 15
  timeOfDay: 's' | 'm' | 'a' | 'p' | 'r' | 'n'; // s=sunrise, m=noon, a=afternoon, p=evening/pradosha, r=moonrise, n=midnight
  name: string | ((monthIdx: number, isAdhika: boolean) => string);
  category: 'Festival' | 'Vrat' | 'Jayanti' | 'Sankranti' | 'Parva';
  isMajor: boolean;
  isAfternoonPriority?: boolean;
}

export const FESTIVAL_RULES: RawFestivalRule[] = [
  // Chaitra (Month 0)
  { monthIdx: 0, paksha: 'S', tithi: 1, timeOfDay: 's', name: 'Gudi Padwa / Ugadi / Chaitra Navratri begins', category: 'Festival', isMajor: true },
  { monthIdx: 0, paksha: 'S', tithi: 9, timeOfDay: 'm', name: 'Rama Navami', category: 'Festival', isMajor: true },
  { monthIdx: 0, paksha: 'S', tithi: 13, timeOfDay: 's', name: 'Mahavir Jayanti', category: 'Jayanti', isMajor: true },
  { monthIdx: 0, paksha: 'S', tithi: 15, timeOfDay: 's', name: 'Hanuman Jayanti', category: 'Festival', isMajor: true },

  // Vaishakha (Month 1)
  { monthIdx: 1, paksha: 'S', tithi: 3, timeOfDay: 's', name: 'Akshaya Tritiya', category: 'Festival', isMajor: true },
  { monthIdx: 1, paksha: 'S', tithi: 15, timeOfDay: 'm', name: 'Buddha Purnima', category: 'Jayanti', isMajor: true },

  // Jyeshtha (Month 2)
  { monthIdx: 2, paksha: 'S', tithi: 10, timeOfDay: 'm', name: 'Ganga Dussehra', category: 'Festival', isMajor: true },
  { monthIdx: 2, paksha: 'S', tithi: 15, timeOfDay: 'm', name: 'Vat Purnima', category: 'Vrat', isMajor: true },

  // Ashadha (Month 3)
  { monthIdx: 3, paksha: 'S', tithi: 2, timeOfDay: 's', name: 'Jagannath Rath Yatra', category: 'Festival', isMajor: true },
  { monthIdx: 3, paksha: 'S', tithi: 11, timeOfDay: 's', name: 'Devshayani Ekadashi (Ashadhi Ekadashi)', category: 'Vrat', isMajor: true },
  { monthIdx: 3, paksha: 'S', tithi: 15, timeOfDay: 'm', name: 'Guru Purnima', category: 'Festival', isMajor: true },

  // Shravana (Month 4)
  { monthIdx: 4, paksha: 'S', tithi: 5, timeOfDay: 's', name: 'Nag Panchami', category: 'Festival', isMajor: true },
  { monthIdx: 4, paksha: 'S', tithi: 15, timeOfDay: 's', name: 'Raksha Bandhan', category: 'Festival', isMajor: true },
  { monthIdx: 4, paksha: 'K', tithi: 8, timeOfDay: 'n', name: 'Krishna Janmashtami', category: 'Festival', isMajor: true },

  // Bhadrapada (Month 5)
  { monthIdx: 5, paksha: 'S', tithi: 3, timeOfDay: 's', name: 'Hartalika Teej', category: 'Festival', isMajor: true },
  { monthIdx: 5, paksha: 'S', tithi: 4, timeOfDay: 'm', name: 'Ganesh Chaturthi', category: 'Festival', isMajor: true },
  { monthIdx: 5, paksha: 'S', tithi: 14, timeOfDay: 's', name: 'Anant Chaturdashi', category: 'Festival', isMajor: true },
  { monthIdx: 5, paksha: 'K', tithi: 15, timeOfDay: 'a', name: 'Sarvapitri Amavasya (Mahalaya)', category: 'Parva', isMajor: true },

  // Ashwin (Month 6)
  { monthIdx: 6, paksha: 'S', tithi: 1, timeOfDay: 's', name: 'Sharad Navratri begins (Ghatasthapana)', category: 'Festival', isMajor: true },
  { monthIdx: 6, paksha: 'S', tithi: 8, timeOfDay: 's', name: 'Durga Ashtami (Maha Ashtami)', category: 'Festival', isMajor: true },
  { monthIdx: 6, paksha: 'S', tithi: 9, timeOfDay: 'm', name: 'Maha Navami', category: 'Festival', isMajor: true },
  { monthIdx: 6, paksha: 'S', tithi: 10, timeOfDay: 'a', name: 'Dussehra (Vijayadashami)', category: 'Festival', isMajor: true },
  { monthIdx: 6, paksha: 'S', tithi: 15, timeOfDay: 'p', name: 'Sharad Purnima (Kojagari)', category: 'Festival', isMajor: true },
  { monthIdx: 6, paksha: 'K', tithi: 4, timeOfDay: 'r', name: 'Karwa Chauth', category: 'Vrat', isMajor: true },
  { monthIdx: 6, paksha: 'K', tithi: 8, timeOfDay: 'p', name: 'Ahoi Ashtami', category: 'Vrat', isMajor: true },
  { monthIdx: 6, paksha: 'K', tithi: 13, timeOfDay: 'p', name: 'Dhanteras (Dhanatrayodashi)', category: 'Festival', isMajor: true },
  { monthIdx: 6, paksha: 'K', tithi: 14, timeOfDay: 's', name: 'Naraka Chaturdashi (Chhoti Diwali)', category: 'Festival', isMajor: true },
  { monthIdx: 6, paksha: 'K', tithi: 15, timeOfDay: 'p', name: 'Diwali (Lakshmi Puja)', category: 'Festival', isMajor: true },

  // Kartik (Month 7)
  { monthIdx: 7, paksha: 'S', tithi: 1, timeOfDay: 's', name: 'Govardhan Puja / Annakut', category: 'Festival', isMajor: true },
  { monthIdx: 7, paksha: 'S', tithi: 2, timeOfDay: 'a', name: 'Bhai Dooj (Yama Dwitiya)', category: 'Festival', isMajor: true, isAfternoonPriority: true },
  { monthIdx: 7, paksha: 'S', tithi: 6, timeOfDay: 'p', name: 'Chhath Puja (Surya Shashthi)', category: 'Festival', isMajor: true },
  { monthIdx: 7, paksha: 'S', tithi: 11, timeOfDay: 's', name: 'Prabodhini Ekadashi (Devutthana)', category: 'Vrat', isMajor: true },
  { monthIdx: 7, paksha: 'S', tithi: 12, timeOfDay: 'p', name: 'Tulsi Vivah', category: 'Festival', isMajor: true },
  { monthIdx: 7, paksha: 'S', tithi: 15, timeOfDay: 'p', name: 'Kartik Purnima / Dev Diwali', category: 'Festival', isMajor: true },
  { monthIdx: 7, paksha: 'K', tithi: 8, timeOfDay: 'n', name: 'Kalabhairav Jayanti', category: 'Jayanti', isMajor: true },

  // Margashirsha (Month 8)
  { monthIdx: 8, paksha: 'S', tithi: 11, timeOfDay: 's', name: 'Mokshada Ekadashi / Gita Jayanti', category: 'Festival', isMajor: true },
  { monthIdx: 8, paksha: 'S', tithi: 15, timeOfDay: 'm', name: 'Dattatreya Jayanti', category: 'Jayanti', isMajor: true },

  // Pausha (Month 9)
  { monthIdx: 9, paksha: 'S', tithi: 11, timeOfDay: 's', name: 'Pausha Putrada Ekadashi', category: 'Vrat', isMajor: true },
  { monthIdx: 9, paksha: 'S', tithi: 15, timeOfDay: 'p', name: 'Paush Purnima / Shakambhari Jayanti', category: 'Festival', isMajor: true },
  { monthIdx: 9, paksha: 'K', tithi: 15, timeOfDay: 's', name: 'Pausha Amavasya', category: 'Parva', isMajor: false },

  // Magha (Month 10)
  { monthIdx: 10, paksha: 'S', tithi: 5, timeOfDay: 's', name: 'Vasant Panchami (Saraswati Puja)', category: 'Festival', isMajor: true },
  { monthIdx: 10, paksha: 'S', tithi: 7, timeOfDay: 's', name: 'Ratha Saptami', category: 'Festival', isMajor: true },
  { monthIdx: 10, paksha: 'K', tithi: 14, timeOfDay: 'n', name: 'Maha Shivaratri', category: 'Festival', isMajor: true },

  // Phalguna (Month 11)
  { monthIdx: 11, paksha: 'S', tithi: 15, timeOfDay: 'p', name: 'Holika Dahan', category: 'Festival', isMajor: true },
  { monthIdx: 11, paksha: 'K', tithi: 1, timeOfDay: 's', name: 'Holi / Dhulivandan (Rangwali Holi)', category: 'Festival', isMajor: true },

  // Monthly Recurring Vrats:
  // Ekadashi Vrats
  {
    monthIdx: null,
    paksha: 'S',
    tithi: 11,
    timeOfDay: 's',
    name: (m, isAdhika) => (isAdhika ? 'Padmini Ekadashi' : `${EKADASHI_NAMES_SHUKLA[m % 12]} Ekadashi`),
    category: 'Vrat',
    isMajor: false,
  },
  {
    monthIdx: null,
    paksha: 'K',
    tithi: 11,
    timeOfDay: 's',
    name: (m, isAdhika) => (isAdhika ? 'Parama Ekadashi' : `${EKADASHI_NAMES_KRISHNA[(m + 1) % 12]} Ekadashi`),
    category: 'Vrat',
    isMajor: false,
  },
  // Pradosh Vrat
  { monthIdx: null, paksha: 'S', tithi: 13, timeOfDay: 'p', name: 'Shukla Pradosh Vrat', category: 'Vrat', isMajor: false },
  { monthIdx: null, paksha: 'K', tithi: 13, timeOfDay: 'p', name: 'Krishna Pradosh Vrat', category: 'Vrat', isMajor: false },
  // Chaturthi Vrats
  { monthIdx: null, paksha: 'S', tithi: 4, timeOfDay: 'm', name: 'Vinayaka Chaturthi', category: 'Vrat', isMajor: false },
  { monthIdx: null, paksha: 'K', tithi: 4, timeOfDay: 'r', name: 'Sankashti Chaturthi', category: 'Vrat', isMajor: false },
  // Masik Shivaratri
  { monthIdx: null, paksha: 'K', tithi: 14, timeOfDay: 'n', name: 'Masik Shivaratri', category: 'Vrat', isMajor: false },
  // Purnima & Amavasya
  { monthIdx: null, paksha: 'S', tithi: 15, timeOfDay: 'p', name: 'Purnima Vrat', category: 'Parva', isMajor: false },
  { monthIdx: null, paksha: 'K', tithi: 15, timeOfDay: 's', name: 'Amavasya', category: 'Parva', isMajor: false },
];

/**
 * Returns lunar month index and adhika flag for a given JD timestamp
 */
export function getMasaAtJd(jd: number): { amantaIndex: number; isAdhika: boolean } {
  const nm1 = findNewMoon(jd, 'prev');
  const nm2 = findNewMoon(nm1 + 5, 'next');
  const sunRashi1 = Math.floor(getSunSiderealLongitude(nm1 + 1e-5) / 30);
  const sunRashi2 = Math.floor(getSunSiderealLongitude(nm2 - 1e-5) / 30);
  const isAdhika = sunRashi1 === sunRashi2;
  const amantaIndex = (sunRashi1 + 1) % 12;
  return { amantaIndex, isAdhika };
}

// Bounded per-day raw festival cache eliminates 3x redundant solar/lunar math during year sweeps
const RAW_FESTIVAL_DAY_CACHE = new Map<string, { event: FestivalEvent; rule: RawFestivalRule }[]>();
const MAX_RAW_FESTIVAL_CACHE = 2000;

/**
 * Calculate raw festivals occurring on a specific Gregorian date
 */
function getRawFestivals(
  year: number,
  month: number,
  day: number,
  location: GeoLocation
): { event: FestivalEvent; rule: RawFestivalRule }[] {
  const cacheKey = `${year}-${month}-${day}_${location.latitude.toFixed(4)}_${location.longitude.toFixed(4)}_${location.altitude ?? 0}`;
  const cached = RAW_FESTIVAL_DAY_CACHE.get(cacheKey);
  if (cached) {
    return cached;
  }

  const sunTimes = calculateSunTimes(year, month, day, location.latitude, location.longitude, location.altitude);
  const sr = sunTimes.sunrise.getTime();
  const ss = sunTimes.sunset.getTime();

  // Key prayer & muhurta checkpoints of the day
  const checkpoints: Record<'s' | 'm' | 'a' | 'p' | 'r' | 'n', number> = {
    s: sr,
    m: (sr + ss) / 2, // Madhyahna (Solar Noon)
    a: sr + 0.7 * (ss - sr), // Aparahna (Afternoon)
    p: ss + 45 * 60000, // Pradosha (Evening twilight ~45 min after sunset)
    r: ss + 150 * 60000, // Approximate Moonrise checkpoint
    n: (ss + sr + 86400000) / 2, // Nishita (Midnight)
  };

  // Determine Prevailing Tithi at each checkpoint
  const tithiAtCheckpoints: Record<string, { paksha: 'S' | 'K'; tithi: number; jd: number }> = {};
  for (const k of ['s', 'm', 'a', 'p', 'r', 'n'] as const) {
    const cpJd = toJulianDay(new Date(checkpoints[k]));
    const el = getElongation(cpJd);
    const tiIdx = Math.floor(el / 12);
    tithiAtCheckpoints[k] = {
      paksha: tiIdx < 15 ? 'S' : 'K',
      tithi: (tiIdx % 15) + 1,
      jd: cpJd,
    };
  }

  const results: { event: FestivalEvent; rule: RawFestivalRule }[] = [];
  const hitKeys = new Set<string>();

  for (const rule of FESTIVAL_RULES) {
    let cp = tithiAtCheckpoints[rule.timeOfDay];
    let isMatch = cp.paksha === rule.paksha && cp.tithi === rule.tithi;

    // Special Dharmasindhu rule for Holika Dahan: Must not be performed in Bhadra (Vishti Karana)
    // Defer to Day 2 only if Day 2 preserves Purnima through the daytime (midday).
    if (rule.name === 'Holika Dahan') {
      const elP = getElongation(toJulianDay(new Date(checkpoints.p)));
      const elN = getElongation(toJulianDay(new Date(checkpoints.n)));
      const isBhadraActive = elP >= 168 && elP < 174;
      const isBhadraPastMidnight = elN >= 168 && elN < 174;

      // Check if Day 2 preserves Purnima until late afternoon (within 90 mins of sunset)
      const nextNearSunsetJd = toJulianDay(new Date(ss + 86400000 - 90 * 60000));
      const nextNearSunsetTithi = Math.floor(getElongation(nextNearSunsetJd) / 12) + 1;

      if (isMatch && isBhadraActive && isBhadraPastMidnight && nextNearSunsetTithi === 15) {
        // Day 2 preserves Purnima until late afternoon, defer to Day 2 evening
        isMatch = false;
      } else if (!isMatch) {
        // Check if previous evening was deferred to today
        const prevElP = getElongation(toJulianDay(new Date(checkpoints.p - 86400000)));
        const prevElN = getElongation(toJulianDay(new Date(checkpoints.n - 86400000)));
        const thisNearSunsetJd = toJulianDay(new Date(ss - 90 * 60000));
        const thisNearSunsetTithi = Math.floor(getElongation(thisNearSunsetJd) / 12) + 1;
        if (prevElP >= 168 && prevElP < 174 && prevElN >= 168 && prevElN < 174 && thisNearSunsetTithi === 15) {
          isMatch = true;
          cp = tithiAtCheckpoints.p;
        }
      }
    }

    // Special Dharmasindhu rule for Krishna Janmashtami:
    // Celebrated on the solar day following the midnight Nishita birth moment;
    // when Nishita itself skips Ashtami (Nishita Kshaya, e.g. 2026-09-04), fall back
    // to the solar day holding Ashtami at sunrise/daytime.
    if (rule.name === 'Krishna Janmashtami') {
      const prevNishitaMs = (ss - 86400000 + sr) / 2;
      const prevNishitaJd = toJulianDay(new Date(prevNishitaMs));
      const elPrevN = getElongation(prevNishitaJd);
      const tiIdx = Math.floor(elPrevN / 12);
      const paksha = tiIdx < 15 ? 'S' : 'K';
      const tithi = (tiIdx % 15) + 1;
      isMatch = paksha === 'K' && tithi === 8;
      if (isMatch) {
        cp = { paksha: 'K', tithi: 8, jd: prevNishitaJd };
      } else {
        const currNishitaCp = tithiAtCheckpoints.n;
        const currHasNishita = currNishitaCp.paksha === 'K' && currNishitaCp.tithi === 8;
        if (!currHasNishita) {
          const srCp = tithiAtCheckpoints.s;
          const midCp = tithiAtCheckpoints.m;
          const pradCp = tithiAtCheckpoints.p;
          if (srCp.paksha === 'K' && srCp.tithi === 8) {
            isMatch = true;
            cp = srCp;
          } else if (midCp.paksha === 'K' && midCp.tithi === 8) {
            isMatch = true;
            cp = midCp;
          } else if (pradCp.paksha === 'K' && pradCp.tithi === 8) {
            isMatch = true;
            cp = pradCp;
          }
        }
      }
    }

    // Secondary vyapti rule: if festival is sunrise-based, but tithi begins slightly after sunrise and covers midday
    if (!isMatch && rule.timeOfDay === 's') {
      const middayCp = tithiAtCheckpoints.m;
      if (middayCp.paksha === rule.paksha && middayCp.tithi === rule.tithi) {
        // Dharmasindhu rule: Udaya Tithi takes precedence. For Purnima (Tithi 15), any touch at sunrise
        // suffices. For other tithis, at least 3 Muhurtas (~2h 24m) after next sunrise is required.
        const nextSunriseMs = sr + 86400000;
        const nextSunriseJd = toJulianDay(new Date(nextSunriseMs));
        const nextEl = getElongation(nextSunriseJd);
        const nextTiIdx = Math.floor(nextEl / 12);
        const nextPaksha = nextTiIdx < 15 ? 'S' : 'K';
        const nextTithi = (nextTiIdx % 15) + 1;
        const nextTouchesSunrise = nextPaksha === rule.paksha && nextTithi === rule.tithi;

        let nextHasSufficientVyapti = false;
        if (nextTouchesSunrise) {
          if (rule.tithi === 15) {
            nextHasSufficientVyapti = true; // Any sunrise touch suffices for Purnima festivals
          } else {
            // Check tithi at 3 Muhurtas (144 minutes) after next sunrise
            const threeMuhurtasLaterJd = toJulianDay(new Date(nextSunriseMs + 144 * 60000));
            const elLater = getElongation(threeMuhurtasLaterJd);
            const laterTiIdx = Math.floor(elLater / 12);
            const laterPaksha = laterTiIdx < 15 ? 'S' : 'K';
            const laterTithi = (laterTiIdx % 15) + 1;
            nextHasSufficientVyapti = laterPaksha === rule.paksha && laterTithi === rule.tithi;
          }
        }

        if (!nextTouchesSunrise || !nextHasSufficientVyapti) {
          isMatch = true;
          cp = middayCp;
        }
      }
    } else if (!isMatch && rule.timeOfDay === 'n' && rule.name !== 'Krishna Janmashtami') {
      // Dharmasindhu rule: If Nishita (midnight) does not have the tithi due to night kshaya,
      // fallback to the day having maximum daytime / pradosha vyapti.
      const pradoshaCp = tithiAtCheckpoints.p;
      const middayCp = tithiAtCheckpoints.m;
      const sunriseCp = tithiAtCheckpoints.s;
      if (pradoshaCp.paksha === rule.paksha && pradoshaCp.tithi === rule.tithi) {
        isMatch = true;
        cp = pradoshaCp;
      } else if (middayCp.paksha === rule.paksha && middayCp.tithi === rule.tithi) {
        isMatch = true;
        cp = middayCp;
      } else if (sunriseCp.paksha === rule.paksha && sunriseCp.tithi === rule.tithi) {
        isMatch = true;
        cp = sunriseCp;
      }
    } else if (!isMatch && rule.timeOfDay === 'r') {
      // Moonrise fallback: If tithi does not cover late moonrise due to tithi transition,
      // fallback to the day having pradosha (evening), afternoon, or midday vyapti.
      const pradoshaCp = tithiAtCheckpoints.p;
      const afternoonCp = tithiAtCheckpoints.a;
      const middayCp = tithiAtCheckpoints.m;
      if (pradoshaCp.paksha === rule.paksha && pradoshaCp.tithi === rule.tithi) {
        isMatch = true;
        cp = pradoshaCp;
      } else if (afternoonCp.paksha === rule.paksha && afternoonCp.tithi === rule.tithi) {
        isMatch = true;
        cp = afternoonCp;
      } else if (middayCp.paksha === rule.paksha && middayCp.tithi === rule.tithi) {
        isMatch = true;
        cp = middayCp;
      }
    }

    if (!isMatch) continue;

    // Monthly deduplication key for recurring vrats (also prevent duplicate Shukla Ekadashi across Festival/Vrat rules, including function-named rules)
    const ruleLabel = typeof rule.name === 'string' ? rule.name : '';
    const isShuklaEkadashiRule =
      rule.paksha === 'S' &&
      rule.tithi === 11 &&
      (rule.monthIdx === null || ruleLabel.includes('Ekadashi'));
    const dedupKey = isShuklaEkadashiRule
      ? 'S_11_Ekadashi'
      : `${rule.paksha}_${rule.tithi}_${rule.category}`;
    if ((rule.monthIdx === null || dedupKey === 'S_11_Ekadashi') && hitKeys.has(dedupKey)) continue;

    const masaInfo = getMasaAtJd(cp.jd);

    // Verify month match for annual festivals
    if (rule.monthIdx !== null) {
      if (rule.monthIdx !== masaInfo.amantaIndex || masaInfo.isAdhika) {
        continue;
      }
    }

    hitKeys.add(dedupKey);

    const festivalName =
      typeof rule.name === 'function'
        ? rule.name(masaInfo.amantaIndex, masaInfo.isAdhika)
        : rule.name;

    results.push({
      event: {
        name: festivalName,
        nameDevanagari: festivalName, // Could be enhanced with Devanagari lookup
        isMajor: rule.isMajor,
        category: rule.category,
      },
      rule,
    });
  }

  // Check Solar Sankranti on this day (Sun entering a new sidereal sign between previous sunset and current sunset)
  const prevSunsetJd = toJulianDay(new Date(ss - 86400000));
  const currSunsetJd = toJulianDay(new Date(ss));
  const rashiPrev = Math.floor(getSunSiderealLongitude(prevSunsetJd) / 30);
  const rashiCurr = Math.floor(getSunSiderealLongitude(currSunsetJd) / 30);

  if (rashiPrev !== rashiCurr) {
    const isMakar = rashiCurr === 9; // Makara (Capricorn)
    const name = isMakar ? 'Makar Sankranti / Pongal / Uttarayana' : `${RASHI_NAMES[rashiCurr]} Sankranti`;
    results.push({
      event: {
        name,
        nameDevanagari: name,
        isMajor: true,
        category: 'Sankranti',
        description: `Sun transit into sidereal ${RASHI_NAMES[rashiCurr]}.`,
      },
      rule: {
        monthIdx: null,
        paksha: 'S',
        tithi: 1,
        timeOfDay: 's',
        name,
        category: 'Sankranti',
        isMajor: true,
      },
    });
  }

  if (RAW_FESTIVAL_DAY_CACHE.size >= MAX_RAW_FESTIVAL_CACHE) {
    const oldestKey = RAW_FESTIVAL_DAY_CACHE.keys().next().value;
    if (oldestKey) RAW_FESTIVAL_DAY_CACHE.delete(oldestKey);
  }
  RAW_FESTIVAL_DAY_CACHE.set(cacheKey, results);
  return results;
}

export function parseCivilDate(
  dateInput: Date | string,
  timezone: string
): { year: number; month: number; day: number; isoDate: string } {
  if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
    const [y, m, d] = dateInput.split('-').map(Number);
    const check = new Date(Date.UTC(y, m - 1, d));
    if (check.getUTCFullYear() === y && check.getUTCMonth() === m - 1 && check.getUTCDate() === d) {
      return { year: y, month: m, day: d, isoDate: dateInput };
    }
    const fallback = new Date(Date.UTC(check.getUTCFullYear(), check.getUTCMonth(), check.getUTCDate()));
    return {
      year: fallback.getUTCFullYear(),
      month: fallback.getUTCMonth() + 1,
      day: fallback.getUTCDate(),
      isoDate: fallback.toISOString().slice(0, 10),
    };
  }
  const rawD = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  const d = Number.isNaN(rawD.getTime()) ? new Date() : rawD;
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d);
    const [year, month, day] = parts.split('-').map(Number);
    return { year, month, day, isoDate: parts };
  } catch {
    const year = d.getUTCFullYear();
    const month = d.getUTCMonth() + 1;
    const day = d.getUTCDate();
    const isoDate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return { year, month, day, isoDate };
  }
}

/**
 * Filter multi-day overlaps (picks the optimal day for a festival)
 */
export function calculateFestivals(
  date: Date | string,
  location: GeoLocation
): FestivalEvent[] {
  const { year: y, month: m, day: d } = parseCivilDate(date, location.timezone);

  const currentDay = getRawFestivals(y, m, d, location);
  if (currentDay.length === 0) {
    return [];
  }

  // Check previous and next day to resolve 2-day spans
  const prevDate = new Date(Date.UTC(y, m - 1, d - 1, 12, 0, 0));
  const nextDate = new Date(Date.UTC(y, m - 1, d + 1, 12, 0, 0));

  const prevNames = new Set(
    getRawFestivals(prevDate.getUTCFullYear(), prevDate.getUTCMonth() + 1, prevDate.getUTCDate(), location).map(
      (x) => x.event.name
    )
  );
  const nextNames = new Set(
    getRawFestivals(nextDate.getUTCFullYear(), nextDate.getUTCMonth() + 1, nextDate.getUTCDate(), location).map(
      (x) => x.event.name
    )
  );

  return currentDay
    .filter(({ event, rule }) => {
      // If priority is afternoon/evening and both today and tomorrow trigger, pick today or tomorrow appropriately
      if (rule.isAfternoonPriority) {
        return !nextNames.has(event.name);
      }
      return !prevNames.has(event.name);
    })
    .map((x) => x.event);
}

/**
 * Find upcoming major festivals up to 180 days ahead
 */
export function calculateUpcomingFestivals(
  startDate: Date | string,
  location: GeoLocation,
  maxResults: number = 6
): UpcomingFestival[] {
  const results: UpcomingFestival[] = [];
  const { year, month, day } = parseCivilDate(startDate, location.timezone);
  const startMs = Date.UTC(year, month - 1, day, 12, 0, 0);

  for (let dayOffset = 1; dayOffset <= 200 && results.length < maxResults; dayOffset++) {
    const curDate = new Date(startMs + dayOffset * 86400000);
    const curIso = curDate.toISOString().slice(0, 10);
    const dayFestivals = calculateFestivals(curIso, location).filter((f) => f.isMajor);

    if (dayFestivals.length > 0) {
      results.push({
        date: curDate,
        isoDate: curIso,
        daysRemaining: dayOffset,
        festivals: dayFestivals,
      });
    }
  }

  return results;
}
