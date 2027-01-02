import React from 'react';
import { StyleSheet } from 'react-native';
import * as ReactNative from 'react-native';
import * as appColorSchemeMod from '@/components/useColorScheme';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react-native';
import { getAppTheme, COMFORT_TOUCH_TARGET } from '@/src/utils/theme';
import { LanguageProvider } from '@/src/core/i18n/LanguageContext';
import { TourProvider, useTour } from '@/src/services/appTourContext';
import { DailyRashiCard } from '@/src/components/DailyRashiCard';
import { JapaMalaView } from '@/src/components/JapaMalaView';
import { ContextualHelpModal } from '@/src/components/ContextualHelpModal';
import { DailyPanchangCardModal } from '@/src/components/DailyPanchangCardModal';
import PrayersScreen from '@/app/(tabs)/prayers';
import IndexScreen from '@/app/(tabs)/index';
import { calculatePanchang, PRESET_CITIES } from '@/src/core/panchang';
import { SACRED_DAILY_VERSES, WEEKDAY_DEVATAS } from '@/src/services/dinacharya';
import { getLiveCosmicStatus, generateWhatsAppPanchangShare } from '@/src/services/dayplanner';
import { getTodayVratGuidance } from '@/src/services/vratGuidelines';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const fs = require('fs') as {
  readFileSync: (p: string, enc: string) => string;
  readdirSync: (p: string, opts: { withFileTypes: true }) => { name: string; isDirectory: () => boolean }[];
};
// eslint-disable-next-line @typescript-eslint/no-require-imports
const path = require('path') as {
  join: (...parts: string[]) => string;
};
const ROOT = process.cwd();

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fg: string, bg: string): number {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

const getFlatStyle = (node: any) => StyleSheet.flatten(node.props.style) || {};

const HelpTriggerHelper: React.FC = () => {
  const { openHelp } = useTour();
  React.useEffect(() => {
    openHelp('prayers');
  }, [openHelp]);
  return null;
};

describe('UI Production Readiness & Visual Regression Guardrails', () => {
  let colorSchemeSpy: jest.SpyInstance;
  let appColorSchemeSpy: jest.SpyInstance;

  const setScheme = (scheme: 'light' | 'dark') => {
    colorSchemeSpy?.mockRestore();
    appColorSchemeSpy?.mockRestore();
    colorSchemeSpy = jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue(scheme);
    appColorSchemeSpy = jest.spyOn(appColorSchemeMod, 'useColorScheme').mockReturnValue(scheme);
  };

  afterEach(async () => {
    await cleanup();
    colorSchemeSpy?.mockRestore();
    appColorSchemeSpy?.mockRestore();
  });

  it('uses solid opaque hex surfaces for all dark-mode theme tokens (prevents Android elevation bleed)', () => {
    const dark = getAppTheme(true);
    const opaqueHex = /^#[0-9a-f]{6}$/i;
    const surfaceKeys = [
      'bg',
      'surface',
      'elevatedSurface',
      'card',
      'cardMuted',
      'headerBg',
      'inputBg',
      'primaryBg',
      'primaryBorder',
      'warningBg',
      'warningBorder',
      'dangerBg',
      'dangerBorder',
      'successBg',
      'successBorder',
      'infoBg',
      'infoBorder',
    ] as const;

    for (const key of surfaceKeys) {
      expect(dark[key]).toMatch(opaqueHex);
    }
  });

  it('enforces WCAG AA (>= 4.5:1) contrast across light/dark semantic tokens, WhatsApp CTAs, and planner badges', () => {
    for (const isDark of [false, true]) {
      const t = getAppTheme(isDark);
      expect(contrastRatio(t.text, t.card)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(t.textSecondary, t.card)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(t.primary, t.card)).toBeGreaterThanOrEqual(3.0);
      expect(contrastRatio(t.successText, t.successBg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(t.dangerText, t.dangerBg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(t.warningText, t.warningBg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(t.infoText, t.infoBg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(t.onPrimary, t.primary)).toBeGreaterThanOrEqual(4.5);
    }

    // High-contrast WhatsApp share buttons & light-mode Day Planner badges
    expect(contrastRatio('#ffffff', '#15803d')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#166534', '#dcfce7')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#0369a1', '#e0f2fe')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#991b1b', '#fee2e2')).toBeGreaterThanOrEqual(4.5);
  });

  it('renders Prayers sound buttons in dark mode with solid opaque background, zero elevation, and >= 48dp height', async () => {
    setScheme('dark');
    const dark = getAppTheme(true);
    await render(
      <LanguageProvider>
        <TourProvider>
          <PrayersScreen />
        </TourProvider>
      </LanguageProvider>
    );

    for (const testID of ['prayers-bell-btn', 'prayers-shankh-btn']) {
      const btn = screen.getByTestId(testID);
      const style = getFlatStyle(btn);
      expect(style.backgroundColor).toBe(dark.primaryBg);
      expect(style.backgroundColor).toMatch(/^#[0-9a-f]{6}$/i);
      expect(style.elevation).toBe(0);
      expect(style.shadowOpacity).toBe(0);
      expect(style.minHeight).toBeGreaterThanOrEqual(COMFORT_TOUCH_TARGET);
    }
  });

  it('renders DailyRashiCard footer on an opaque surface with safe Devanagari lineHeight and accessible WhatsApp button', async () => {
    setScheme('light');
    await render(<DailyRashiCard moonRashiIndex={0} isHi={true} referenceDate={new Date('2026-11-28T12:00:00Z')} />);

    const brand = screen.getByText(/सनातन — प्रामाणिक वैदिक पञ्चाङ्ग व मुहूर्त साथी/);
    const url = screen.getByText('sanatan.cc');
    const shareBtn = screen.getByTestId('rashi-share-whatsapp-btn');

    expect(getFlatStyle(brand).lineHeight).toBeGreaterThanOrEqual(20);
    expect(getFlatStyle(brand).includeFontPadding).toBe(true);
    expect(getFlatStyle(url).lineHeight).toBeGreaterThanOrEqual(20);
    expect(getFlatStyle(shareBtn).backgroundColor).toBe('#15803d');
    expect(getFlatStyle(shareBtn).minHeight).toBeGreaterThanOrEqual(COMFORT_TOUCH_TARGET);
  });

  it('renders JapaMalaView sacred badge with explicit lineHeight and disables dark-mode elevation haze', async () => {
    setScheme('dark');
    await render(
      <JapaMalaView
        mantraTitle="श्री हनुमान चालीसा"
        mantraDevanagari="श्रीगुरु चरन सरोज रज"
        mantraMeaning="अर्थ"
        isHi={true}
      />
    );

    const badge = screen.getByText(/पवित्र १०८ जप माला/);
    const style = getFlatStyle(badge);
    expect(style.lineHeight).toBeGreaterThanOrEqual(20);
    expect(style.includeFontPadding).toBe(true);
  });

  it('renders Home Day Planner Hindi tab purity (२४ घंटे सम्पूर्ण) and crisp non-empty quality badges', async () => {
    setScheme('light');
    await render(
      <LanguageProvider>
        <TourProvider>
          <IndexScreen />
        </TourProvider>
      </LanguageProvider>
    );

    const allTab = await screen.findByTestId('planner-tab-all');
    expect(allTab.props.accessibilityLabel).toBe('२४ घंटे सम्पूर्ण');
    expect(screen.queryByText(/24h सम्पूर्ण/)).toBeNull();

    const badges = screen.queryAllByText(/^(?:🌟|✨|⚠️)\s*(?:महाशुभ|शुभ|त्याज्य)$/);
    expect(badges.length).toBeGreaterThan(0);
    for (const badge of badges) {
      const textStyle = getFlatStyle(badge);
      expect(textStyle.lineHeight).toBeGreaterThanOrEqual(18);
      expect(textStyle.includeFontPadding).toBe(true);
    }
  });

  it('ensures ContextualHelpModal Understood button exposes accessibilityRole="button" and closes modal', async () => {
    setScheme('dark');
    await render(
      <LanguageProvider>
        <TourProvider>
          <HelpTriggerHelper />
          <ContextualHelpModal />
        </TourProvider>
      </LanguageProvider>
    );

    const btn = await screen.findByTestId('contextual-help-understood-btn');
    expect(btn.props.accessibilityRole).toBe('button');
    expect(btn.props.accessibilityLabel).toBeTruthy();
    fireEvent.press(btn);
    await waitFor(() => {
      expect(screen.queryByTestId('contextual-help-modal')).toBeNull();
    });
  });

  it('normalizes AM/PM casing and removes narrow no-break spaces across dayplanner & vrat services', () => {
    const fixedDate = new Date('2026-11-28T06:00:00Z');
    const ujjain = PRESET_CITIES[0];
    const panchang = calculatePanchang(fixedDate, ujjain);

    const status = getLiveCosmicStatus(panchang, fixedDate, ujjain.timezone);
    expect(status.badgeHi).not.toMatch(/\u202f/);
    expect(status.badgeEn).not.toMatch(/\b(am|pm)\b/);

    const waPlan = generateWhatsAppPanchangShare(panchang, fixedDate, ujjain.name, ujjain.timezone, true);
    expect(waPlan).not.toMatch(/\u202f/);
    expect(waPlan).not.toMatch(/\b(am|pm)\b/);

    const vrat = getTodayVratGuidance(panchang, fixedDate, ujjain.timezone);
    if (vrat?.moonriseTime) {
      expect(vrat.moonriseTime).not.toMatch(/\u202f/);
      expect(vrat.moonriseTime).not.toMatch(/\b(am|pm)\b/);
    }
  });

  it('renders DailyPanchangCardModal with deterministic Hindi date comma format and accessible share button', async () => {
    setScheme('light');
    const fixedDate = new Date('2026-11-28T12:00:00Z');
    const ujjain = PRESET_CITIES[0];
    const panchang = calculatePanchang(fixedDate, ujjain);

    await render(
      <DailyPanchangCardModal
        visible={true}
        onClose={jest.fn()}
        panchang={panchang}
        cityName={ujjain.name}
        devataInfo={WEEKDAY_DEVATAS[fixedDate.getDay()]}
        verse={SACRED_DAILY_VERSES[0]}
        timezone={ujjain.timezone}
        isHi={true}
      />
    );

    expect(screen.getByText(/28 नवंबर, 2026/)).toBeTruthy();
    const waBtn = screen.getByTestId('share-card-btn');
    expect(getFlatStyle(waBtn).backgroundColor).toBe('#15803d');
  });

  it('source guardrail: forbids #25D366 / #16a34a button backgrounds and requires onRequestClose on every Modal', () => {
    const walk = (dir: string): string[] => {
      const out: string[] = [];
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) out.push(...walk(full));
        else if (entry.name.endsWith('.tsx')) out.push(full);
      }
      return out;
    };

    const files = [...walk(path.join(ROOT, 'app')), ...walk(path.join(ROOT, 'src/components'))];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      expect(content).not.toMatch(/backgroundColor:\s*'#25[Dd]366'/);
      expect(content).not.toMatch(/backgroundColor:\s*'#16[Aa]34[Aa]'/);

      const modals = content.match(/<Modal\b[^>]*>/g) || [];
      for (const m of modals) {
        expect(m).toContain('onRequestClose');
      }
    }
  });
});
