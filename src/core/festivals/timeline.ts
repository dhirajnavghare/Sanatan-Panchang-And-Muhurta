import { GeoLocation } from '../panchang/types';
import { calculateFestivals, getMasaAtJd, parseCivilDate } from '../panchang/festivals';
import { cleanFestivalName, cleanPujaMuhurta } from '../i18n/formatters';
import { getElongation } from '../panchang/panchang-calc';
import { calculateSunTimes, toJulianDay } from '../panchang/astronomy';
import {
  LUNAR_MONTHS,
  LUNAR_MONTHS_DEVANAGARI,
  TITHI_NAMES,
  TITHI_DEVANAGARI,
} from '../panchang/constants';
import {
  FestivalTimelineItem,
  FestivalTimelineFilterOptions,
  FestivalTimelineResponse,
  FestivalCategory,
} from './types';
import {
  FESTIVAL_METADATA_MAP,
  RITU_DATA,
  MONTH_NAMES_MAP,
  DAY_OF_WEEK_MAP,
} from './metadata';

// In-memory LRU cache for yearly festival timelines
const festivalYearCache = new Map<string, FestivalTimelineItem[]>();
const MAX_CACHE_ENTRIES = 40;

function getCacheKey(year: number, location: GeoLocation): string {
  const alt = location.altitude ?? 0;
  const dip = location.useElevationDip ? 1 : 0;
  return `${year}_${location.latitude.toFixed(3)}_${location.longitude.toFixed(3)}_${alt}_${dip}_${location.timezone}`;
}

function getDefaultHindiMeta(
  name: string,
  masaNameDevanagari: string
): { pujaMuhurtaHi: string; significanceHi: string; ritualsHi: string[] } {
  const lower = name.toLowerCase();
  if (lower.includes('ekadashi')) {
    return {
      pujaMuhurtaHi: 'प्रातः सूर्योदय पूजन एवं द्वादशी पारण',
      significanceHi: `${masaNameDevanagari} मास की पावन एकादशी तिथि भगवान श्रीहरि विष्णु को समर्पित है। इस दिन अन्न त्याग कर भक्तिपूर्वक उपवास करने से पाप क्षय और आत्मशुद्धि प्राप्त होती है।`,
      ritualsHi: [
        'प्रातः स्नान कर तुलसीदल, पीले पुष्प व पंचामृत से श्रीविष्णु पूजन करें।',
        'एकादशी व्रत में अन्न व चावल से परहेज कर फलाहार एवं "ॐ नमो भगवते वासुदेवाय" जप करें।',
        'अगले दिन द्वादशी को हरिवासर समाप्त होने पर दान देकर पारण करें।',
      ],
    };
  }
  if (lower.includes('pradosh')) {
    return {
      pujaMuhurtaHi: 'सूर्यास्त के उपरांत प्रदोष काल',
      significanceHi: `${masaNameDevanagari} मास की त्रयोदशी तिथि को प्रदोष काल में भगवान शिव एवं माता पार्वती की उपासना आरोग्य, शांति और कष्ट निवारण प्रदान करती है।`,
      ritualsHi: [
        'सायंकाल सूर्यास्त के आस-पास स्वच्छ श्वेत वस्त्र धारण कर शिवलिंग पूजन करें।',
        'गंगाजल, कच्चा दूध, बिल्वपत्र व धतूरा अर्पित कर "ॐ नमः शिवाय" जप करें।',
        'प्रदोष व्रत कथा व आरती के पश्चात सात्विक फलाहार ग्रहण करें।',
      ],
    };
  }
  if (lower.includes('sankashti')) {
    return {
      pujaMuhurtaHi: 'सायंकाल गणेश पूजन एवं चन्द्रोदय अर्घ्य',
      significanceHi: `${masaNameDevanagari} कृष्ण चतुर्थी (संकष्टी) विघ्नहर्ता श्रीगणेश को समर्पित है। चन्द्रोदय दर्शन व अर्घ्य उपरांत ही यह पावन व्रत पूर्ण होता है।`,
      ritualsHi: [
        'प्रातः व्रत संकल्प लेकर सायंकाल श्रीगणेश को २१ दूर्वा व मोदक अर्पित करें।',
        'संकट नाशन गणेश स्तोत्र का पाठ करें।',
        'रात्रि में चन्द्रमा को जल व अक्षत से अर्घ्य देकर व्रत खोलें।',
      ],
    };
  }
  if (lower.includes('vinayaka')) {
    return {
      pujaMuhurtaHi: 'मध्याह्न (दोपहर) श्रीगणेश पूजन',
      significanceHi: `${masaNameDevanagari} शुक्ल चतुर्थी को विनायक चतुर्थी कहते हैं। मध्याह्न काल में श्रीगणेश पूजा से बुद्धि, शुभता और कार्य सिद्धि प्राप्त होती है।`,
      ritualsHi: [
        'दोपहर के समय श्रीगणेश को सिन्दूर, लाल पुष्प व मोदक समर्पित करें।',
        'गणेश अथर्वशीर्ष अथवा चालीसा का पाठ करें।',
        'शुक्ल चतुर्थी की रात्रि को चन्द्र दर्शन से परहेज करें।',
      ],
    };
  }
  if (lower.includes('shivaratri')) {
    return {
      pujaMuhurtaHi: 'निशीथ काल (मध्यरात्रि शिव पूजन)',
      significanceHi: `${masaNameDevanagari} कृष्ण चतुर्दशी मासिक शिवरात्रि भगवान शिव की परम प्रिय रात्रि है, जो ध्यान, मंत्र-जप और आत्मबल बढ़ाती है।`,
      ritualsHi: [
        'शिवलिंग पर जल, दूध, भस्म व बिल्वपत्र अर्पित करें।',
        'महामृत्युंजय मन्त्र या पंचाक्षरी मन्त्र का शांत मन से जप करें।',
      ],
    };
  }
  if (lower.includes('purnima')) {
    return {
      pujaMuhurtaHi: 'प्रातः स्नान, सत्यनारायण कथा एवं चन्द्र अर्घ्य',
      significanceHi: `${masaNameDevanagari} पूर्णिमा तिथि श्री सत्यनारायण कथा, पवित्र स्नान, दान तथा पूर्ण चन्द्र दर्शन के लिए अत्यंत शुभ मानी जाती है।`,
      ritualsHi: [
        'पवित्र नदी अथवा गंगाजल युक्त जल से प्रातः स्नान करें।',
        'श्री सत्यनारायण कथा श्रवण कर पंजीरी व पंचामृत प्रसाद वितरित करें।',
        'संध्या को पूर्ण चन्द्रमा को जल का अर्घ्य दें।',
      ],
    };
  }
  if (lower.includes('amavasya')) {
    return {
      pujaMuhurtaHi: 'मध्याह्न पितृ तर्पण एवं दीपदान',
      significanceHi: `${masaNameDevanagari} अमावस्या पितरों के तर्पण, श्राद्ध, गौ-सेवा तथा संध्या दीपदान से कुल शांति व पितृ आशीर्वाद प्रदान करती है।`,
      ritualsHi: [
        'दक्षिण मुख होकर तिल, कुश व जल से पितृ तर्पण करें।',
        'जरूरतमंदों, गाय व पक्षियों को अन्न दान दें।',
      ],
    };
  }
  if (lower.includes('sankranti')) {
    return {
      pujaMuhurtaHi: 'सूर्योदय के समय पुण्य काल स्नान व दान',
      significanceHi: 'सूर्य देव के राशि परिवर्तन (संक्रान्ति) का यह पुण्य काल पवित्र स्नान, सूर्य अर्घ्य और तिल-अन्न दान के लिए सर्वश्रेष्ठ माना गया है।',
      ritualsHi: [
        'पुण्य काल में पवित्र स्नान कर उगते सूर्य को अर्घ्य दें।',
        'आदित्य हृदय स्तोत्र का पाठ एवं तिल, गुड़ या अन्न दान करें।',
      ],
    };
  }
  return {
    pujaMuhurtaHi: 'दिन भर शास्त्रसम्मत शुभ मुहूर्त',
    significanceHi: `पावन ${masaNameDevanagari} मास में सनातन धर्म का यह पुण्य पर्व भक्ति, सदाचार और लोककल्याण का संदेश देता है।`,
    ritualsHi: [
      'प्रातः स्नान, दीप प्रज्वलन एवं इष्ट देव का विधिपूर्वक पूजन करें।',
      'पवित्र स्तोत्र पाठ, जप एवं सात्विक आहार का पालन करें।',
      'यथाशक्ति अन्न, वस्त्र अथवा जल दान कर पुण्य अर्जित करें।',
    ],
  };
}

/**
 * Appends all resolved festivals for a single day offset (0-based from Jan 1) into `allItems`.
 */
function appendDayFestivals(
  year: number,
  d: number,
  location: GeoLocation,
  allItems: FestivalTimelineItem[]
): void {
  const dateObj = new Date(Date.UTC(year, 0, 1 + d, 12, 0, 0));
  const iso = dateObj.toISOString().slice(0, 10);
  const dayFestivals = calculateFestivals(iso, location);

  if (dayFestivals.length === 0) {
    return;
  }

  const [y, m, dayNum] = iso.split('-').map(Number);
  const dayOfWeekNum = dateObj.getUTCDay();
  const dayInfo = DAY_OF_WEEK_MAP[dayOfWeekNum] || { english: 'Day', hindi: 'दिन' };

  const monthName = MONTH_NAMES_MAP[m - 1]?.monthName || 'Month';
  const monthNameHindi = MONTH_NAMES_MAP[m - 1]?.monthNameHindi || 'माह';
  const formattedDate = `${dayInfo.english}, ${monthName} ${dayNum}, ${y}`;
  const formattedDateDevanagari = `${dayInfo.hindi}, ${dayNum} ${monthNameHindi} ${y}`;

  const sunTimes = calculateSunTimes(y, m, dayNum, location.latitude, location.longitude, location.altitude, !!location.useElevationDip);
  const jd = toJulianDay(sunTimes.sunrise);
  const masaInfo = getMasaAtJd(jd);
  const elongation = getElongation(jd);
  const tiIdx = Math.floor(elongation / 12);
  const isShukla = tiIdx < 15;
  const paksha = isShukla ? 'Shukla' : 'Krishna';
  const tithiIdx15 = tiIdx % 15;

  const baseMasaName = LUNAR_MONTHS[masaInfo.amantaIndex] || 'Chaitra';
  const masaName = masaInfo.isAdhika ? `Adhika ${baseMasaName}` : baseMasaName;
  const masaNameDevanagari = masaInfo.isAdhika
    ? `अधिक ${LUNAR_MONTHS_DEVANAGARI[masaInfo.amantaIndex] || 'चैत्र'}`
    : LUNAR_MONTHS_DEVANAGARI[masaInfo.amantaIndex] || 'चैत्र';

  const tithiName =
    tiIdx === 14 ? 'Purnima' : tiIdx === 29 ? 'Amavasya' : TITHI_NAMES[tithiIdx15] || 'Pratipada';
  const tithiNameDevanagari =
    tiIdx === 14
      ? 'पूर्णिमा'
      : tiIdx === 29
      ? 'अमावस्या'
      : TITHI_DEVANAGARI[tithiIdx15] || 'प्रतिपदा';

  const ritu = RITU_DATA[masaInfo.amantaIndex] || {
    name: 'Vasanta (Spring)',
    nameDevanagari: 'वसन्त ऋतु',
  };

  for (let idx = 0; idx < dayFestivals.length; idx++) {
    const f = dayFestivals[idx];
    const meta = FESTIVAL_METADATA_MAP[f.name];
    const isEkadashi = f.name.toLowerCase().includes('ekadashi');
    const category: FestivalTimelineItem['category'] = isEkadashi
      ? 'Vrat'
      : (f.category as FestivalTimelineItem['category']);

    const slug = `${f.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')}-${iso}`;

    const defaultHi = getDefaultHindiMeta(f.name, masaNameDevanagari);
    const pujaMuhurta = meta?.pujaMuhurta || 'Auspicious Muhurta across day';
    allItems.push({
      id: slug || `fest-${iso}-${idx}`,
      name: f.name,
      nameDevanagari: meta?.nameDevanagari || cleanFestivalName(f.nameDevanagari || f.name, true),
      category,
      isMajor: f.isMajor,
      date: iso,
      formattedDate,
      formattedDateDevanagari,
      dayOfWeek: dayInfo.english,
      dayOfWeekDevanagari: dayInfo.hindi,
      daysRemaining: 0,
      timeStatus: 'upcoming',
      masaName,
      masaNameDevanagari,
      paksha,
      tithiName,
      tithiNameDevanagari,
      ritu: ritu.name,
      rituDevanagari: ritu.nameDevanagari,
      deity: meta?.deity,
      deityDevanagari: meta?.deityDevanagari,
      pujaMuhurta,
      pujaMuhurtaHi: meta?.pujaMuhurtaHi || cleanPujaMuhurta(pujaMuhurta, true) || defaultHi.pujaMuhurtaHi,
      significance:
        meta?.significance ||
        f.description ||
        `Auspicious observance during sacred ${masaName} masa in Sanatan Dharma.`,
      significanceHi: meta?.significanceHi || defaultHi.significanceHi,
      rituals: meta?.rituals || [
        'Morning prayer, bath, and temple worship.',
        'Fasting and sacred mantra recitation per tradition.',
        'Charity and food offerings to the needy.',
      ],
      ritualsHi: meta?.ritualsHi || defaultHi.ritualsHi,
      panchangUrl: `/panchang?date=${iso}`,
    });
  }
}

function storeYearCache(year: number, location: GeoLocation, allItems: FestivalTimelineItem[]): void {
  if (festivalYearCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = festivalYearCache.keys().next().value;
    if (oldestKey) festivalYearCache.delete(oldestKey);
  }
  festivalYearCache.set(getCacheKey(year, location), allItems);
}

/**
 * High-performance computation of all festivals for a Gregorian calendar year (Jan 1 to Dec 31)
 */
function computeYearFestivals(year: number, location: GeoLocation): FestivalTimelineItem[] {
  const allItems: FestivalTimelineItem[] = [];
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const daysInYear = isLeap ? 366 : 365;

  for (let d = 0; d < daysInYear; d++) {
    appendDayFestivals(year, d, location, allItems);
  }

  storeYearCache(year, location, allItems);
  return allItems;
}

export function hasFestivalYearCached(year: number, location: GeoLocation): boolean {
  return festivalYearCache.has(getCacheKey(year, location));
}

/**
 * Returns festival timeline response with search, category filtering, and month pagination
 */
export function getFestivalTimeline(
  options: FestivalTimelineFilterOptions,
  location: GeoLocation
): FestivalTimelineResponse {
  const { year } = options;

  const cacheKey = getCacheKey(year, location);
  let baseItems = festivalYearCache.get(cacheKey);
  if (baseItems) {
    // Refresh insertion order for true LRU eviction
    festivalYearCache.delete(cacheKey);
    festivalYearCache.set(cacheKey, baseItems);
  }

  if (!baseItems) {
    baseItems = computeYearFestivals(year, location);
  }

  return buildTimelineResponse(baseItems, options, location);
}

/**
 * Yields across micro-chunks while warming the year cache so navigation/tours remain responsive.
 */
export async function getFestivalTimelineAsync(
  options: FestivalTimelineFilterOptions,
  location: GeoLocation,
  shouldCancel?: () => boolean
): Promise<FestivalTimelineResponse | null> {
  const { year } = options;
  const cacheKey = getCacheKey(year, location);
  if (!festivalYearCache.has(cacheKey)) {
    const allItems: FestivalTimelineItem[] = [];
    const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    const daysInYear = isLeap ? 366 : 365;
    const CHUNK_DAYS = 12;

    for (let d = 0; d < daysInYear; d++) {
      if (shouldCancel?.()) return null;
      appendDayFestivals(year, d, location, allItems);
      if ((d + 1) % CHUNK_DAYS === 0 && d + 1 < daysInYear) {
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
      }
    }
    if (shouldCancel?.()) return null;
    storeYearCache(year, location, allItems);
  }

  if (shouldCancel?.()) return null;
  return getFestivalTimeline(options, location);
}

function buildTimelineResponse(
  baseItems: FestivalTimelineItem[],
  options: FestivalTimelineFilterOptions,
  location: GeoLocation
): FestivalTimelineResponse {
  const { year, category = 'all', month, searchQuery, anchorDate } = options;
  const anchorIso = anchorDate || parseCivilDate(new Date(), location.timezone).isoDate;
  const [aY, aM, aD] = anchorIso.split('-').map(Number);
  const anchorMidnightMs = Date.UTC(aY, aM - 1, aD, 0, 0, 0);

  // Update daysRemaining and timeStatus for each item
  const enrichedItems = baseItems.map((item) => {
    const [iY, iM, iD] = item.date.split('-').map(Number);
    const itemMidnightMs = Date.UTC(iY, iM - 1, iD, 0, 0, 0);
    const diffDays = Math.round((itemMidnightMs - anchorMidnightMs) / 86400000);

    let timeStatus: FestivalTimelineItem['timeStatus'] = 'upcoming';
    if (diffDays < 0) timeStatus = 'past';
    else if (diffDays === 0) timeStatus = 'today';

    return {
      ...item,
      daysRemaining: diffDays,
      timeStatus,
    };
  });

  // Calculate dynamic category counts across the full year
  const categoriesList: {
    id: FestivalCategory;
    label: string;
    labelDevanagari: string;
    count: number;
  }[] = [
    { id: 'all', label: 'All Celebrations', labelDevanagari: 'सभी पर्व', count: enrichedItems.length },
    {
      id: 'major',
      label: 'Major Festivals',
      labelDevanagari: 'प्रमुख त्योहार',
      count: enrichedItems.filter((i) => i.isMajor).length,
    },
    {
      id: 'vrat',
      label: 'Vrats & Fasts',
      labelDevanagari: 'व्रत एवं उपवास',
      count: enrichedItems.filter((i) => i.category === 'Vrat').length,
    },
    {
      id: 'ekadashi',
      label: 'Ekadashi',
      labelDevanagari: 'एकादशी व्रत',
      count: enrichedItems.filter((i) => i.name.toLowerCase().includes('ekadashi')).length,
    },
    {
      id: 'jayanti',
      label: 'Jayanti & Avatara',
      labelDevanagari: 'जयंती पर्व',
      count: enrichedItems.filter((i) => i.category === 'Jayanti').length,
    },
    {
      id: 'sankranti',
      label: 'Sankranti Transits',
      labelDevanagari: 'संक्रांति',
      count: enrichedItems.filter((i) => i.category === 'Sankranti').length,
    },
  ];

  // Calculate monthly counts
  const monthsList = MONTH_NAMES_MAP.map((m) => {
    const count = enrichedItems.filter((i) => {
      const monthNum = parseInt(i.date.slice(5, 7), 10);
      return monthNum === m.monthNumber;
    }).length;
    return {
      monthNumber: m.monthNumber,
      monthName: m.monthName,
      monthNameHindi: m.monthNameHindi,
      count,
    };
  });

  // Filter based on requested parameters
  let filtered = enrichedItems;

  if (category && category !== 'all') {
    if (category === 'major') {
      filtered = filtered.filter((i) => i.isMajor);
    } else if (category === 'ekadashi') {
      filtered = filtered.filter((i) => i.name.toLowerCase().includes('ekadashi'));
    } else {
      const targetCat =
        category === 'vrat'
          ? 'Vrat'
          : category === 'jayanti'
          ? 'Jayanti'
          : category === 'sankranti'
          ? 'Sankranti'
          : category === 'parva'
          ? 'Parva'
          : category === 'festival'
          ? 'Festival'
          : null;
      if (targetCat) {
        filtered = filtered.filter((i) => i.category === targetCat);
      }
    }
  }

  if (month && month >= 1 && month <= 12) {
    filtered = filtered.filter((i) => parseInt(i.date.slice(5, 7), 10) === month);
  }

  if (searchQuery && searchQuery.trim().length > 0) {
    const q = searchQuery.toLowerCase().trim();
    filtered = filtered.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        i.nameDevanagari.toLowerCase().includes(q) ||
        i.masaName.toLowerCase().includes(q) ||
        i.masaNameDevanagari.toLowerCase().includes(q) ||
        (i.deity && i.deity.toLowerCase().includes(q)) ||
        i.significance.toLowerCase().includes(q)
    );
  }

  // Find the next upcoming festival
  const upcomingCandidates = enrichedItems.filter((i) => i.daysRemaining >= 0 && i.isMajor);
  const nextUpcoming = upcomingCandidates.length > 0 ? upcomingCandidates[0] : null;

  return {
    year,
    totalCount: filtered.length,
    location,
    categories: categoriesList,
    months: monthsList,
    festivals: filtered,
    nextUpcoming,
  };
}
