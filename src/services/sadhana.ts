import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Ionicons } from '@expo/vector-icons';

export interface SadhanaHabit {
  id: string;
  titleHi: string;
  titleEn: string;
  descHi: string;
  descEn: string;
  iconName: keyof typeof Ionicons.glyphMap;
  timeContext: string;
  timeContextHi: string;
}

export const DAILY_SADHANA_HABITS: SadhanaHabit[] = [
  {
    id: 'brahma_smaran',
    titleHi: 'प्रातः स्मरण व कर-दर्शन',
    titleEn: 'Morning Gratitude & Palm Viewing',
    descHi: 'कराग्रे वसते लक्ष्मीः... श्लोक व माता भूमि को प्रणाम',
    descEn: 'Reciting Kara Darshanam upon waking & bowing to Earth',
    iconName: 'sunny',
    timeContext: '04:30 - 07:00 AM',
    timeContextHi: 'प्रातः जागरण समय',
  },
  {
    id: 'surya_arghya',
    titleHi: 'सूर्य अर्घ्य व गायत्री जप',
    titleEn: 'Surya Arghya & Gayatri Mantra',
    descHi: 'ताम्बे के पात्र से सूर्य देव को जल अर्पण व गायत्री मन्त्र',
    descEn: 'Offering water to Surya Dev with Gayatri Mantra',
    iconName: 'water',
    timeContext: '06:00 - 08:30 AM',
    timeContextHi: 'सूर्योदय वेला',
  },
  {
    id: 'deity_puja',
    titleHi: 'दैनिक इष्ट पूजा व जप',
    titleEn: 'Daily Deity Worship & Japa',
    descHi: 'वार के अधिष्ठाता देव का ध्यान एवं १ माला जप',
    descEn: 'Devotion to weekday deity & 1 round of Japa',
    iconName: 'flame',
    timeContext: 'Morning / Abhijit',
    timeContextHi: 'प्रातः अथवा अभिजित काल',
  },
  {
    id: 'satvik_karma',
    titleHi: 'सात्विक कर्म व गीता स्वाध्याय',
    titleEn: 'Righteous Karma & Gita Study',
    descHi: 'पक्षी-गो-सेवा, परोपकार अथवा श्रीमद्भगवद्गीता का १ श्लोक',
    descEn: 'Selfless charity/animal feeding or 1 Gita verse study',
    iconName: 'book',
    timeContext: 'Midday',
    timeContextHi: 'दिन के समय',
  },
  {
    id: 'sayam_sandhya',
    titleHi: 'सायं दीप प्रज्वलन व चालीसा',
    titleEn: 'Evening Diya & Hanuman Chalisa',
    descHi: 'तुलसी/मन्दिर में सायं दीपक व श्री हनुमान चालीसा पाठ',
    descEn: 'Lighting evening lamp at Tulsi/altar & Chalisa chant',
    iconName: 'sparkles',
    timeContext: '06:00 - 08:00 PM',
    timeContextHi: 'गोधूलि वेला',
  },
];

const STORAGE_KEY_PREFIX = '@sanatan_sadhana_';
const STREAK_KEY = '@sanatan_sadhana_streak';

export function getDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getPreviousDateKey(dateKey: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return null;
  const [y, m, d] = dateKey.split('-').map(Number);
  const prev = new Date(Date.UTC(y, m - 1, d - 1, 12, 0, 0));
  return prev.toISOString().slice(0, 10);
}

export async function getCompletedHabits(dateKey: string = getDateKey()): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY_PREFIX + dateKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export async function toggleHabitCompletion(
  habitId: string,
  dateKey: string = getDateKey()
): Promise<{ completedIds: string[]; streak: number; failed?: boolean }> {
  const current = await getCompletedHabits(dateKey);
  try {
    const updated = current.includes(habitId)
      ? current.filter((id) => id !== habitId)
      : [...current, habitId];

    await AsyncStorage.setItem(STORAGE_KEY_PREFIX + dateKey, JSON.stringify(updated));

    // Update streak if the selected day has >= 3 habits completed
    const streak = await calculateAndUpdateStreak(dateKey, updated.length >= 3);
    return { completedIds: updated, streak };
  } catch {
    const streak = await getSadhanaStreak(dateKey);
    return { completedIds: current, streak, failed: true };
  }
}

export async function getSadhanaStreak(todayKey: string = getDateKey()): Promise<number> {
  try {
    const raw = await AsyncStorage.getItem(STREAK_KEY);
    if (!raw) return 0;
    const data = JSON.parse(raw);
    const streak = typeof data?.streak === 'number' && data.streak > 0 ? data.streak : 0;
    const lastDate = typeof data?.lastDate === 'string' ? data.lastDate : '';
    const yesterdayKey = getPreviousDateKey(todayKey);
    if (!lastDate || (lastDate !== todayKey && lastDate !== yesterdayKey)) {
      return 0;
    }
    return streak;
  } catch {
    return 0;
  }
}

async function calculateAndUpdateStreak(todayKey: string, todayQualified: boolean): Promise<number> {
  try {
    const raw = await AsyncStorage.getItem(STREAK_KEY);
    let streak = 0;
    let lastActiveDate = '';

    if (raw) {
      const data = JSON.parse(raw);
      streak = typeof data?.streak === 'number' && data.streak > 0 ? data.streak : 0;
      lastActiveDate = typeof data?.lastDate === 'string' ? data.lastDate : '';
    }

    if (todayQualified && lastActiveDate !== todayKey) {
      const realTodayKey = getDateKey();
      // Never rewind or inflate streak when toggling older past dates or future dates
      if (todayKey > realTodayKey || (lastActiveDate && todayKey < lastActiveDate)) {
        return streak;
      }

      const prevKey = getPreviousDateKey(todayKey);
      if (prevKey && lastActiveDate === prevKey) {
        streak += 1;
      } else {
        streak = 1;
      }
      lastActiveDate = todayKey;
      await AsyncStorage.setItem(STREAK_KEY, JSON.stringify({ streak, lastDate: lastActiveDate }));
    }

    return streak;
  } catch {
    return 0;
  }
}
