import React, { useState, useMemo } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  useColorScheme,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { calculatePanchang, GeoLocation } from '@/src/core/panchang';
import { parseCivilDate } from '@/src/core/panchang/festivals';
import { cleanFestivalName } from '@/src/core/i18n/formatters';
import { triggerHaptic } from '@/src/services/sacredAudio';
import { Radius, Spacing } from '@/constants/Colors';
import { getAppTheme, MIN_TOUCH_TARGET } from '@/src/utils/theme';

import { CalendarSystem } from '@/src/core/i18n/LanguageContext';

interface MonthlyCalendarGridProps {
  currentDate: Date;
  onSelectDate: (date: Date) => void;
  location: GeoLocation;
  isHi: boolean;
  calendarSystem?: CalendarSystem;
}

interface CalendarDayInfo {
  date: Date;
  dayNumber: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  isSelected: boolean;
  tithiName: string;
  tithiIndex: number;
  isEkadashi: boolean;
  isPurnima: boolean;
  isAmavasya: boolean;
  isPradosh: boolean;
  hasFestival: boolean;
  festivalName?: string;
}

export function MonthlyCalendarGrid({
  currentDate,
  onSelectDate,
  location,
  isHi,
  calendarSystem = 'purnimanta',
}: MonthlyCalendarGridProps) {
  const isDark = useColorScheme() === 'dark';
  const theme = getAppTheme(isDark);
  // Viewing month state synced automatically to location.timezone civil date
  const propCivil = parseCivilDate(currentDate, location.timezone);
  const propYear = propCivil.year;
  const propMonth = propCivil.month - 1;
  const baseKey = `${propYear}-${propMonth}`;
  const [monthNav, setMonthNav] = useState<{
    baseKey: string;
    year: number;
    month: number;
  } | null>(null);
  const viewYear = monthNav?.baseKey === baseKey ? monthNav.year : propYear;
  const viewMonth = monthNav?.baseKey === baseKey ? monthNav.month : propMonth;

  const monthNamesEn = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const monthNamesHi = [
    'जनवरी', 'फरवरी', 'मार्च', 'अप्रैल', 'मई', 'जून',
    'जुलाई', 'अगस्त', 'सितम्बर', 'अक्टूबर', 'नवम्बर', 'दिसम्बर',
  ];

  const weekHeadersEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const weekHeadersHi = ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'];

  const handlePrevMonth = async () => {
    await triggerHaptic('tap');
    if (viewMonth === 0) {
      setMonthNav({ baseKey, year: viewYear - 1, month: 11 });
    } else {
      setMonthNav({ baseKey, year: viewYear, month: viewMonth - 1 });
    }
  };

  const handleNextMonth = async () => {
    await triggerHaptic('tap');
    if (viewMonth === 11) {
      setMonthNav({ baseKey, year: viewYear + 1, month: 0 });
    } else {
      setMonthNav({ baseKey, year: viewYear, month: viewMonth + 1 });
    }
  };

  const handleJumpToday = async () => {
    await triggerHaptic('tap');
    const today = new Date();
    setMonthNav(null);
    onSelectDate(today);
  };

  // Build heavy monthly astronomy grid once per month/location/language (independent of selected day tap)
  const monthBaseDays = useMemo(() => {
    const days: Omit<CalendarDayInfo, 'isToday' | 'isSelected'>[] = [];
    const totalDaysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
    const startingDayOfWeek = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay(); // 0 for Sunday

    const makeIso = (y: number, m0: number, dayNum: number) => {
      const dt = new Date(Date.UTC(y, m0, dayNum, 12, 0, 0));
      return {
        date: dt,
        iso: dt.toISOString().slice(0, 10),
        dayNumber: dt.getUTCDate(),
      };
    };

    // 1. Previous month trailing days
    const prevMonthLastDay = new Date(Date.UTC(viewYear, viewMonth, 0)).getUTCDate();
    for (let i = startingDayOfWeek - 1; i >= 0; i--) {
      const { date: d, iso: dIso, dayNumber } = makeIso(viewYear, viewMonth - 1, prevMonthLastDay - i);
      days.push({
        date: d,
        dayNumber,
        iso: dIso,
        isCurrentMonth: false,
        tithiName: '',
        tithiIndex: 0,
        isEkadashi: false,
        isPurnima: false,
        isAmavasya: false,
        isPradosh: false,
        hasFestival: false,
      } as Omit<CalendarDayInfo, 'isToday' | 'isSelected'> & { iso: string });
    }

    // 2. Current month days with calculated sacred attributes (including festivals!)
    for (let day = 1; day <= totalDaysInMonth; day++) {
      const { date: d, iso: dIso } = makeIso(viewYear, viewMonth, day);

      try {
        const p = calculatePanchang(dIso, location, 'Lahiri', undefined, { includeFestivals: true });
        const tithi = p.tithi.current;
        const pakshaIdx = tithi.pakshaIndex; // 1 to 15
        const isEkadashi = pakshaIdx === 11;
        const isPurnima = tithi.index === 15;
        const isAmavasya = tithi.index === 30;
        const isPradosh = pakshaIdx === 13;
        const hasFest = p.festivals && p.festivals.length > 0;
        const rawFestDeva = hasFest ? p.festivals[0].nameDevanagari || '' : '';
        const festName = hasFest
          ? isHi
            ? (/[\u0900-\u097F]/.test(rawFestDeva)
                ? rawFestDeva
                : cleanFestivalName(p.festivals[0].name, true))
            : cleanFestivalName(p.festivals[0].name, false)
          : undefined;

        days.push({
          date: d,
          dayNumber: day,
          iso: dIso,
          isCurrentMonth: true,
          tithiName: isHi ? tithi.nameDevanagari : tithi.name,
          tithiIndex: tithi.index,
          isEkadashi,
          isPurnima,
          isAmavasya,
          isPradosh,
          hasFestival: hasFest,
          festivalName: festName,
        } as Omit<CalendarDayInfo, 'isToday' | 'isSelected'> & { iso: string });
      } catch {
        days.push({
          date: d,
          dayNumber: day,
          iso: dIso,
          isCurrentMonth: true,
          tithiName: '',
          tithiIndex: 0,
          isEkadashi: false,
          isPurnima: false,
          isAmavasya: false,
          isPradosh: false,
          hasFestival: false,
        } as Omit<CalendarDayInfo, 'isToday' | 'isSelected'> & { iso: string });
      }
    }

    // 3. Next month leading days to complete the 7-column rows
    const remainingSlots = 7 - (days.length % 7);
    if (remainingSlots < 7) {
      for (let i = 1; i <= remainingSlots; i++) {
        const { date: d, iso: dIso } = makeIso(viewYear, viewMonth + 1, i);
        days.push({
          date: d,
          dayNumber: i,
          iso: dIso,
          isCurrentMonth: false,
          tithiName: '',
          tithiIndex: 0,
          isEkadashi: false,
          isPurnima: false,
          isAmavasya: false,
          isPradosh: false,
          hasFestival: false,
        } as Omit<CalendarDayInfo, 'isToday' | 'isSelected'> & { iso: string });
      }
    }

    return days as (Omit<CalendarDayInfo, 'isToday' | 'isSelected'> & { iso: string })[];
  }, [viewYear, viewMonth, location, isHi]);

  const todayIso = parseCivilDate(new Date(), location.timezone).isoDate;
  const selectedIso = parseCivilDate(currentDate, location.timezone).isoDate;

  const gridDays: CalendarDayInfo[] = useMemo(
    () =>
      monthBaseDays.map(({ iso, ...rest }) => ({
        ...rest,
        isToday: iso === todayIso,
        isSelected: iso === selectedIso,
      })),
    [monthBaseDays, todayIso, selectedIso]
  );

  // Representative Panchang for the 15th of the viewing month to get Vikram Samvat and Lunar Month (Masa)
  const monthHeaderInfo = useMemo(() => {
    try {
      const midIso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-15`;
      const p = calculatePanchang(midIso, location);
      const samvat = p.samvat.vikramSamvat;
      const isAmanta = calendarSystem === 'amanta';
      const masaHi = isAmanta
        ? p.masa.amantaNameDevanagari
        : p.masa.purnimantaNameDevanagari;
      const masaEn = isAmanta ? p.masa.amantaName : p.masa.purnimantaName;
      return {
        samvat,
        masa: isHi ? masaHi : masaEn,
      };
    } catch {
      return { samvat: 2083, masa: isHi ? 'मार्गशीर्ष' : 'Margashirsha' };
    }
  }, [viewYear, viewMonth, location, isHi, calendarSystem]);

  return (
    <View
      style={[
        styles.container,
        isDark && { backgroundColor: theme.card, borderColor: theme.border },
      ]}
      testID="monthly-calendar-grid"
    >
      {/* Month Navigation & Samvat Bar */}
      <View style={[styles.monthHeaderRow, isDark && { borderBottomColor: theme.border }]}>
        <View style={{ flex: 1, paddingRight: 8 }}>
          <Text style={[styles.samvatSubtitle, isDark && { color: theme.primary }]}>
            {isHi
              ? `विक्रम संवत् ${monthHeaderInfo.samvat} • ${monthHeaderInfo.masa} मास`
              : `Vikram Samvat ${monthHeaderInfo.samvat} • ${monthHeaderInfo.masa}`}
          </Text>
          <Text style={[styles.gregorianTitle, isDark && { color: theme.text }]}>
            {isHi ? monthNamesHi[viewMonth] : monthNamesEn[viewMonth]} {viewYear}
          </Text>
        </View>

        <View style={styles.navControlsGroup}>
          <TouchableOpacity
            testID="month-nav-prev"
            accessibilityRole="button"
            accessibilityLabel={isHi ? 'पिछला महीना' : 'Previous month'}
            hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
            style={[
              styles.navBtn,
              { minWidth: MIN_TOUCH_TARGET, minHeight: MIN_TOUCH_TARGET },
              isDark && { backgroundColor: theme.cardMuted, borderColor: theme.border },
            ]}
            onPress={handlePrevMonth}
            activeOpacity={0.75}
          >
            <Ionicons name="chevron-back" size={20} color={theme.text} />
          </TouchableOpacity>

          <TouchableOpacity
            testID="month-nav-today"
            accessibilityRole="button"
            accessibilityLabel={isHi ? 'आज की तारीख पर जाएं' : 'Jump to today'}
            hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
            style={[
              styles.todayPill,
              { minHeight: MIN_TOUCH_TARGET, justifyContent: 'center' },
              isDark && { backgroundColor: theme.primaryBg, borderColor: theme.primaryBorder },
            ]}
            onPress={handleJumpToday}
            activeOpacity={0.75}
          >
            <Text style={[styles.todayPillText, isDark && { color: theme.primary }]}>
              {isHi ? 'आज' : 'Today'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            testID="month-nav-next"
            accessibilityRole="button"
            accessibilityLabel={isHi ? 'अगला महीना' : 'Next month'}
            hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
            style={[
              styles.navBtn,
              { minWidth: MIN_TOUCH_TARGET, minHeight: MIN_TOUCH_TARGET },
              isDark && { backgroundColor: theme.cardMuted, borderColor: theme.border },
            ]}
            onPress={handleNextMonth}
            activeOpacity={0.75}
          >
            <Ionicons name="chevron-forward" size={20} color={theme.text} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Weekday Header */}
      <View style={[styles.weekdayRow, isDark && { borderBottomColor: theme.border }]}>
        {(isHi ? weekHeadersHi : weekHeadersEn).map((dayName, idx) => (
          <View key={idx} style={styles.weekdayCell}>
            <Text
              style={[
                styles.weekdayText,
                isDark && { color: theme.textSecondary },
                idx === 0 && { color: isDark ? '#fca5a5' : '#dc2626' }, // Sunday red accent
              ]}
            >
              {dayName}
            </Text>
          </View>
        ))}
      </View>

      {/* Calendar Grid Cells */}
      <View style={styles.gridContainer}>
        {gridDays.map((cell, idx) => {
          if (!cell.isCurrentMonth) {
            return (
              <View
                key={idx}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                style={[styles.cellMuted, isDark && { backgroundColor: theme.bg, borderColor: theme.borderSubtle }]}
              >
                <Text style={[styles.dayNumMuted, isDark && { color: theme.textSubtle }]}>
                  {cell.dayNumber}
                </Text>
              </View>
            );
          }

          return (
            <TouchableOpacity
              key={idx}
              testID={`calendar-cell-${cell.dayNumber}`}
              accessibilityRole="button"
              accessibilityLabel={`${cell.dayNumber}, ${cell.tithiName}${cell.isToday ? (isHi ? ', आज' : ', Today') : ''}${cell.festivalName ? `, ${cell.festivalName}` : ''}`}
              accessibilityState={{ selected: cell.isSelected }}
              style={[
                styles.cell,
                isDark && { backgroundColor: theme.surface, borderColor: theme.border },
                cell.isToday && !cell.isSelected && (isDark ? { backgroundColor: theme.successBg, borderColor: theme.successBorder, borderWidth: 1.5 } : styles.cellToday),
                cell.isSelected && [styles.cellSelected, isDark && { backgroundColor: theme.primaryBg, borderColor: theme.primary }],
              ]}
              onPress={async () => {
                await triggerHaptic('tap');
                onSelectDate(cell.date);
              }}
              activeOpacity={0.75}
            >
              {/* Day Number */}
              <View style={styles.cellHeader}>
                <Text
                  style={[
                    styles.dayNum,
                    isDark && { color: theme.text },
                    cell.isToday && !cell.isSelected && [styles.dayNumToday, isDark && { color: theme.successText }],
                    cell.isSelected && [styles.dayNumSelected, isDark && { color: theme.primary }],
                  ]}
                >
                  {cell.dayNumber}
                </Text>

                {/* Sacred Badge Icon */}
                {cell.isEkadashi && <Text style={styles.badgeEmoji}>🟢</Text>}
                {cell.isPurnima && <Text style={styles.badgeEmoji}>🌕</Text>}
                {cell.isAmavasya && <Text style={styles.badgeEmoji}>🌑</Text>}
                {cell.isPradosh && !cell.isEkadashi && <Text style={styles.badgeEmoji}>🔱</Text>}
                {cell.hasFestival && !cell.isEkadashi && !cell.isPurnima && !cell.isAmavasya && (
                  <Text style={styles.badgeEmoji}>🚩</Text>
                )}
              </View>

              {/* Short Tithi Name */}
              <Text
                style={[
                  styles.tithiText,
                  isDark && { color: theme.textMuted },
                  (cell.isEkadashi || cell.isPurnima) && [styles.tithiHighlight, isDark && { color: theme.primary }],
                  cell.isSelected && [styles.tithiTextSelected, isDark && { color: theme.text }],
                ]}
              >
                {cell.tithiName}
              </Text>
              {cell.isToday && (
                <Text style={[styles.todayCellTag, { color: isDark ? theme.successText : '#15803d' }]}>
                  {isHi ? 'आज' : 'Today'}
                </Text>
              )}
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Sacred Calendar Legend */}
      <View style={[styles.legendRow, isDark && { borderTopColor: theme.border }]}>
        <View style={styles.legendItem}>
          <Text style={styles.legendEmoji}>🟢</Text>
          <Text style={[styles.legendLabel, isDark && { color: theme.textSecondary }]}>{isHi ? 'एकादशी' : 'Ekadashi'}</Text>
        </View>
        <View style={styles.legendItem}>
          <Text style={styles.legendEmoji}>🌕</Text>
          <Text style={[styles.legendLabel, isDark && { color: theme.textSecondary }]}>{isHi ? 'पूर्णिमा' : 'Purnima'}</Text>
        </View>
        <View style={styles.legendItem}>
          <Text style={styles.legendEmoji}>🌑</Text>
          <Text style={[styles.legendLabel, isDark && { color: theme.textSecondary }]}>{isHi ? 'अमावस्या' : 'Amavasya'}</Text>
        </View>
        <View style={styles.legendItem}>
          <Text style={styles.legendEmoji}>🔱</Text>
          <Text style={[styles.legendLabel, isDark && { color: theme.textSecondary }]}>{isHi ? 'प्रदोष' : 'Pradosh'}</Text>
        </View>
        <View style={styles.legendItem}>
          <Text style={styles.legendEmoji}>🚩</Text>
          <Text style={[styles.legendLabel, isDark && { color: theme.textSecondary }]}>{isHi ? 'पर्व/त्योहार' : 'Festival'}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#ffffff',
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: '#f1f1f4',
    marginBottom: Spacing.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  monthHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: Spacing.sm,
    paddingBottom: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: '#f4f4f5',
  },
  samvatSubtitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#b45309',
    letterSpacing: 0.2,
  },
  gregorianTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: '#18181b',
    marginTop: 2,
  },
  navControlsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  navBtn: {
    minWidth: 44,
    minHeight: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    backgroundColor: '#f4f4f5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  todayPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: '#fef3c7',
    borderWidth: 1,
    borderColor: '#fde68a',
  },
  todayPillText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#b45309',
  },
  weekdayRow: {
    flexDirection: 'row',
    marginBottom: 6,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#f4f4f5',
  },
  weekdayCell: {
    flex: 1,
    alignItems: 'center',
  },
  weekdayText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#52525b',
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  cell: {
    width: '14.28%',
    minHeight: 58,
    padding: 4,
    borderRadius: 8,
    justifyContent: 'space-between',
    backgroundColor: '#fafafa',
    borderWidth: 1,
    borderColor: '#f4f4f5',
  },
  cellMuted: {
    width: '14.28%',
    minHeight: 58,
    padding: 4,
    justifyContent: 'flex-start',
    opacity: 0.3,
  },
  cellSelected: {
    backgroundColor: '#fffbeb',
    borderColor: '#d97706',
    borderWidth: 2,
  },
  cellToday: {
    backgroundColor: '#f0fdf4',
    borderColor: '#16a34a',
    borderWidth: 1.5,
  },
  cellHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dayNum: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#18181b',
  },
  dayNumMuted: {
    fontSize: 13,
    color: '#a1a1aa',
  },
  dayNumSelected: {
    color: '#b45309',
    fontWeight: '800',
  },
  dayNumToday: {
    color: '#15803d',
    fontWeight: '800',
  },
  badgeEmoji: {
    fontSize: 11,
  },
  tithiText: {
    fontSize: 11,
    lineHeight: 14,
    color: '#52525b',
    marginTop: 2,
  },
  tithiTextSelected: {
    color: '#92400e',
    fontWeight: '700',
  },
  tithiHighlight: {
    color: '#b45309',
    fontWeight: '700',
  },
  todayCellTag: {
    fontSize: 11,
    lineHeight: 14,
    includeFontPadding: true,
    fontWeight: '800',
    marginTop: 1,
  },
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    flexWrap: 'wrap',
    marginTop: Spacing.md,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: '#f4f4f5',
    gap: 10,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendEmoji: {
    fontSize: 12.5,
  },
  legendLabel: {
    fontSize: 12.5,
    lineHeight: 18,
    includeFontPadding: true,
    color: '#52525b',
    fontWeight: '600',
  },
});
