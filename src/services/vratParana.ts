import { PanchangData, GeoLocation, calculatePanchang, parseCivilDate } from '@/src/core/panchang';

export interface VratParanaDetails {
  isEkadashi: boolean;
  isDwadashi: boolean;
  paranaDate: Date;
  startTime: Date;
  endTime: Date;
  startTimeFormatted: string;
  endTimeFormatted: string;
  hariVasaraEndTime?: Date;
  dwadashiEndTime?: Date;
  guidanceHi: string;
  guidanceEn: string;
  vratNameHi: string;
  vratNameEn: string;
}

/**
 * Calculates Shastric Ekadashi Parana (fast breaking) time window.
 * 
 * Rules per Padma Purana & Hari Bhakti Vilasa:
 * 1. Parana must be performed after Sunrise on Dwadashi.
 * 2. Parana must NOT be done during Hari Vasara (first 1/4th of Dwadashi duration).
 * 3. Parana must be done before Dwadashi tithi ends, if Dwadashi ends before noon.
 * 4. If Dwadashi lasts past noon, Parana must be done during Pratah-Kala (morning window).
 */
export function calculateEkadashiParana(
  panchang: PanchangData,
  location: GeoLocation,
  referenceDate: Date = new Date()
): VratParanaDetails | null {
  try {
    const currentTithiIndex = panchang.tithi.current.pakshaIndex; // 1 to 15
    const isTodayEkadashi = currentTithiIndex === 11;
    const isTodayDwadashi = currentTithiIndex === 12;

    if (!isTodayEkadashi && !isTodayDwadashi) {
      return null;
    }

    const tz = location.timezone || 'Asia/Kolkata';
    const civil = parseCivilDate(referenceDate, tz);
    const nextCivilDate = new Date(Date.UTC(civil.year, civil.month - 1, civil.day + 1, 12, 0, 0));

    // If today is Ekadashi, Parana takes place on the upcoming Dwadashi (handle Vriddhi Ekadashi too)
    let targetDate = isTodayEkadashi
      ? nextCivilDate
      : new Date(Date.UTC(civil.year, civil.month - 1, civil.day, 12, 0, 0));

    let dwadashiPanchang = isTodayDwadashi
      ? panchang
      : calculatePanchang(targetDate, location);

    // Handle Vriddhi Ekadashi where day+1 sunrise is still Ekadashi (pakshaIndex 11)
    if (isTodayEkadashi && dwadashiPanchang.tithi.current.pakshaIndex === 11) {
      targetDate = new Date(Date.UTC(civil.year, civil.month - 1, civil.day + 2, 12, 0, 0));
      dwadashiPanchang = calculatePanchang(targetDate, location);
    }

    const sunrise = new Date(dwadashiPanchang.sunTimes.sunrise);
    const sunset = new Date(dwadashiPanchang.sunTimes.sunset);
    const dayLengthMs = sunset.getTime() - sunrise.getTime();

    // Exact Dwadashi start (from Ekadashi's endTime when available) and end
    const dwadashiEndTime = dwadashiPanchang.tithi.endTime
      ? new Date(dwadashiPanchang.tithi.endTime)
      : new Date(sunrise.getTime() + 8 * 3600 * 1000);

    // Hari Vasara is the first 1/4 of Dwadashi tithi
    let hariVasaraEnd = new Date(sunrise.getTime());
    if (dwadashiPanchang.tithi.current.pakshaIndex === 12) {
      const exactStartMs = isTodayEkadashi && panchang.tithi.endTime
        ? new Date(panchang.tithi.endTime).getTime()
        : null;
      const realDurationMs = exactStartMs !== null && dwadashiEndTime.getTime() > exactStartMs
        ? dwadashiEndTime.getTime() - exactStartMs
        : 24 * 3600 * 1000;
      const startMs = exactStartMs !== null && dwadashiEndTime.getTime() > exactStartMs
        ? exactStartMs
        : dwadashiEndTime.getTime() - realDurationMs;
      const hariEndMs = startMs + realDurationMs / 4;
      if (hariEndMs > sunrise.getTime()) {
        hariVasaraEnd = new Date(hariEndMs);
      }
    }

    // Parana Start: whichever is later between Sunrise and Hari Vasara End
    const paranaStart = new Date(Math.max(sunrise.getTime(), hariVasaraEnd.getTime()));

    // Pratah-Kala window ends approximately 1/5th into the day
    const pratahKalaEnd = new Date(sunrise.getTime() + (dayLengthMs / 5));

    // If Dwadashi ends before noon, Parana must be completed before Dwadashi ends
    let paranaEnd: Date;
    if (dwadashiPanchang.tithi.current.pakshaIndex === 12 && dwadashiEndTime.getTime() < sunrise.getTime() + (dayLengthMs / 2)) {
      paranaEnd = dwadashiEndTime;
    } else {
      paranaEnd = pratahKalaEnd;
    }

    // Ensure paranaEnd is strictly after paranaStart, without exceeding Dwadashi end
    if (paranaEnd.getTime() <= paranaStart.getTime() + 45 * 60 * 1000) {
      const extended = paranaStart.getTime() + 90 * 60 * 1000;
      const cap = dwadashiPanchang.tithi.current.pakshaIndex === 12 ? dwadashiEndTime.getTime() : extended;
      paranaEnd = new Date(Math.max(paranaStart.getTime() + 5 * 60 * 1000, Math.min(extended, cap)));
    }
    const formatT = (d: Date) => {
      try {
        return new Intl.DateTimeFormat('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: true,
          timeZone: tz,
        })
          .format(d)
          .replace(/\u202f/g, ' ')
          .replace(/\b(am|pm)\b/gi, (m) => m.toUpperCase());
      } catch {
        return d
          .toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          .replace(/\u202f/g, ' ')
          .replace(/\b(am|pm)\b/gi, (m) => m.toUpperCase());
      }
    };

    const vratNameHi = `${panchang.tithi.current.pakshaDevanagari} एकादशी`;
    const vratNameEn = `${panchang.tithi.current.paksha} Ekadashi`;

    const guidanceHi = isTodayEkadashi
      ? `कल द्वादशी को सूर्योदय (${formatT(sunrise)}) के पश्चात् एवं हरि वासर समाप्त होने पर पारण करें।`
      : `आज सूर्योदय (${formatT(sunrise)}) के बाद शुभ मुहूर्त में एकादशी व्रत का पारण करें।`;

    const guidanceEn = isTodayEkadashi
      ? `Break fast tomorrow on Dwadashi after Sunrise (${formatT(sunrise)}) and completion of Hari Vasara.`
      : `Break fast today after Sunrise (${formatT(sunrise)}) during the auspicious Dwadashi window.`;

    return {
      isEkadashi: isTodayEkadashi,
      isDwadashi: isTodayDwadashi,
      paranaDate: targetDate,
      startTime: paranaStart,
      endTime: paranaEnd,
      startTimeFormatted: formatT(paranaStart),
      endTimeFormatted: formatT(paranaEnd),
      hariVasaraEndTime: hariVasaraEnd,
      dwadashiEndTime,
      guidanceHi,
      guidanceEn,
      vratNameHi,
      vratNameEn,
    };
  } catch {
    return null;
  }
}
