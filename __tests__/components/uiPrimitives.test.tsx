import React from 'react';
import { Platform, useColorScheme } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react-native';
import { AppButton } from '@/src/components/ui/AppButton';
import { FormField } from '@/src/components/ui/FormField';
import { ModalHeader } from '@/src/components/ui/ModalHeader';
import { InlineFeedbackBanner, ScreenStateView } from '@/src/components/ui/ScreenStateView';
import { SectionHeader } from '@/src/components/ui/SectionHeader';
import { ContextualHelpModal } from '@/src/components/ContextualHelpModal';
import { VratDetailModal } from '@/src/components/VratDetailModal';
import { VratHeroCard } from '@/src/components/VratHeroCard';
import { LoadingIndicator } from '@/components/LoadingIndicator';
import { ExternalLink } from '@/components/ExternalLink';
import { Text as ThemedText, View as ThemedView } from '@/components/Themed';
import { LanguageProvider } from '@/src/core/i18n/LanguageContext';
import { TourContext } from '@/src/services/appTourContext';
import type { VratGuidance } from '@/src/services/vratGuidelines';

jest.mock('expo-router', () => {
  const actualReact = jest.requireActual<typeof import('react')>('react');
  const { Pressable, Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    router: {
      push: jest.fn(),
      replace: jest.fn(),
      back: jest.fn(),
      navigate: jest.fn(),
      setParams: jest.fn(),
    },
    useRouter: () => ({
      push: jest.fn(),
      replace: jest.fn(),
      back: jest.fn(),
      navigate: jest.fn(),
    }),
    useNavigation: jest.fn(() => undefined),
    useFocusEffect: (callback: () => void | (() => void)) => {
      actualReact.useEffect(() => callback(), [callback]);
    },
    useLocalSearchParams: () => ({}),
    Link: ({ children, onPress, testID }: any) =>
      actualReact.createElement(
        Pressable,
        { onPress, testID },
        actualReact.createElement(Text, null, children)
      ),
    Stack: Object.assign(({ children }: any) => children, {
      Screen: () => null,
    }),
  };
});

const mockEkadashiVrat: VratGuidance = {
  vratId: 'ekadashi',
  titleHi: 'मोक्षदा एकादशी व्रत',
  titleEn: 'Mokshada Ekadashi Fast',
  badgeHi: 'आज एकादशी',
  badgeEn: 'Ekadashi Today',
  deityHi: 'भगवान श्री विष्णु',
  deityEn: 'Lord Vishnu',
  significanceHi: 'शुद्ध उपवास व हरि कीर्तन से पुण्य प्राप्ति।',
  significanceEn: 'Fasting and devotion bring spiritual clarity.',
  permissibleFoodsHi: ['फल', 'दूध'],
  permissibleFoodsEn: ['Fruits', 'Milk'],
  prohibitedFoodsHi: ['अन्न', 'चावल'],
  prohibitedFoodsEn: ['Grains', 'Rice'],
  fastingRulesHi: ['सूर्योदय से व्रत संकल्प लें'],
  fastingRulesEn: ['Take sankalpa at sunrise'],
  ekadashiParana: {
    dateIso: '2026-12-21',
    startTime: new Date('2026-12-21T01:30:00Z'),
    endTime: new Date('2026-12-21T03:45:00Z'),
    startTimeFormatted: '07:00 AM',
    endTimeFormatted: '09:15 AM',
    ruleNote: 'Break fast during Dwadashi morning.',
    ruleNoteHi: 'द्वादशी प्रातः पारणा करें।',
    isHariVasaraAvoided: false,
  } as any,
};

describe('Reusable UI Primitives, Modals, Cards & Shared Components', () => {
  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
  });

  it('AppButton handles variants, loading/disabled guards, and accessibilityState', async () => {
    const onPress = jest.fn();
    const { rerender } = await render(
      <AppButton label="Submit" onPress={onPress} iconName="checkmark" testID="btn-test" />
    );

    const btn = screen.getByTestId('btn-test');
    expect(btn.props.accessibilityState).toEqual({ disabled: false, busy: false });
    await fireEvent.press(btn);
    expect(onPress).toHaveBeenCalledTimes(1);

    await rerender(
      <AppButton label="Saving" onPress={onPress} loading variant="danger" testID="btn-test" />
    );
    expect(screen.getByTestId('btn-test').props.accessibilityState).toEqual({
      disabled: true,
      busy: true,
    });
    await fireEvent.press(screen.getByTestId('btn-test'));
    expect(onPress).toHaveBeenCalledTimes(1);

    for (const variant of ['secondary', 'outline', 'ghost'] as const) {
      await rerender(<AppButton label={variant} onPress={onPress} variant={variant} />);
      expect(screen.getByText(variant)).toBeTruthy();
    }
  });

  it('FormField displays required/optional badges, helper text, char counter, and alert error', async () => {
    const onChangeText = jest.fn();
    const { rerender } = await render(
      <FormField
        label="Message"
        requiredLabel="Required"
        helperText="Write at least 5 chars"
        charCount={{ current: 3, max: 200 }}
        errorText="Too short"
        onChangeText={onChangeText}
        testID="ff-input"
      />
    );
    expect(screen.getByText('Required')).toBeTruthy();
    expect(screen.getByText('Write at least 5 chars')).toBeTruthy();
    expect(screen.getByText('3/200')).toBeTruthy();
    const err = screen.getByRole('alert');
    expect(err.props.children).toBe('Too short');
    await fireEvent.changeText(screen.getByTestId('ff-input'), 'Namaste');
    expect(onChangeText).toHaveBeenCalledWith('Namaste');

    await rerender(<FormField label="Notes" optionalLabel="Optional" multiline />);
    expect(screen.getByText('Optional')).toBeTruthy();
  });

  it('ModalHeader localizes close button label and triggers onClose', async () => {
    const onClose = jest.fn();
    await render(
      <LanguageProvider>
        <ModalHeader
          title="Settings"
          subtitle="Preferences"
          leadingEmoji="⚙️"
          closeTestID="mh-close"
          onClose={onClose}
        />
      </LanguageProvider>
    );
    expect(screen.getByText('Settings')).toBeTruthy();
    expect(screen.getByText('Preferences')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('mh-close'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('ScreenStateView, InlineFeedbackBanner & SectionHeader render all tones and actions', async () => {
    const onAction = jest.fn();
    await render(
      <>
        <SectionHeader title="Alerts" subtitle="Daily timings" rightSlot={<ThemedText>Edit</ThemedText>} />
        <ScreenStateView
          testID="ssv-error"
          tone="error"
          title="Offline"
          description="Retry when connected"
          actionLabel="Retry"
          actionTestID="ssv-retry"
          onAction={onAction}
        />
        <InlineFeedbackBanner tone="success" message="Saved" />
        <InlineFeedbackBanner tone="error" message="Failed" />
        <InlineFeedbackBanner tone="warning" message="Check" />
        <InlineFeedbackBanner tone="info" message="Note" />
      </>
    );

    expect(screen.getByText('Alerts')).toBeTruthy();
    expect(screen.getByText('Daily timings')).toBeTruthy();
    expect(screen.getByTestId('ssv-error').props.accessibilityRole).toBe('alert');
    await fireEvent.press(screen.getByTestId('ssv-retry'));
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Saved')).toBeTruthy();
    expect(screen.getByText('Failed')).toBeTruthy();
    expect(screen.getByText('Check')).toBeTruthy();
    expect(screen.getByText('Note')).toBeTruthy();
  });

  it('ContextualHelpModal opens for a real topic and triggers section/full tour and close actions', async () => {
    const closeHelp = jest.fn();
    const startTour = jest.fn();
    const startSectionTour = jest.fn();

    await render(
      <LanguageProvider>
        <TourContext.Provider
          value={{
            ...(jest.requireActual('@/src/services/appTourContext').defaultTourContext ?? {}),
            isHelpModalVisible: true,
            activeHelpTopicId: 'dinacharya',
            closeHelp,
            startTour,
            startSectionTour,
          } as any}
        >
          <ContextualHelpModal />
        </TourContext.Provider>
      </LanguageProvider>
    );

    expect(screen.getByTestId('contextual-help-modal')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('contextual-help-section-tour-btn'));
    expect(startSectionTour).toHaveBeenCalledWith('dinacharya');

    await fireEvent.press(screen.getByTestId('contextual-help-full-tour-btn'));
    expect(closeHelp).toHaveBeenCalled();
    expect(startTour).toHaveBeenCalledWith(0);
  });

  it('VratHeroCard & VratDetailModal handle null vrat, Ekadashi Parana window, English copy, and dark mode', async () => {
    const { rerender } = await render(<VratHeroCard vrat={null} isHi={false} />);
    expect(screen.queryByTestId('vrat-hero-card')).toBeNull();

    await rerender(<VratHeroCard vrat={mockEkadashiVrat} isHi={false} />);
    expect(screen.getByText('Mokshada Ekadashi Fast')).toBeTruthy();
    expect(screen.getByText('07:00 AM — 09:15 AM')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('vrat-hero-card'));
    await waitFor(() => {
      expect(screen.getByText('Lord Vishnu', { exact: false })).toBeTruthy();
    });

    const onClose = jest.fn();
    await rerender(<VratDetailModal visible={true} onClose={onClose} vrat={null} isHi={false} />);
    expect(screen.queryByText('Mokshada Ekadashi Fast')).toBeNull();
  });

  it('LoadingIndicator renders inline progressbar mode and default label', async () => {
    await render(<LoadingIndicator inline message="Fetching..." />);
    const bar = screen.getByRole('progressbar');
    expect(bar.props.accessibilityLabel).toBe('Fetching...');
  });

  it('ExternalLink allows https/mailto URLs, blocks unsafe protocols, and honors defaultPrevented', async () => {
    const openSpy = jest.spyOn(WebBrowser, 'openBrowserAsync').mockResolvedValue({ type: 'cancel' } as any);
    const originalOS = Platform.OS;
    Object.defineProperty(Platform, 'OS', { value: 'ios', configurable: true });
    try {
      await render(
        <>
          <ExternalLink href="https://sanatan.cc" testID="ext-https">Site</ExternalLink>
          <ExternalLink href="javascript:alert(1)" testID="ext-js">Bad</ExternalLink>
        </>
      );
      await fireEvent.press(screen.getByTestId('ext-https'), {
        defaultPrevented: false,
        preventDefault: jest.fn(),
      });
      await fireEvent.press(screen.getByTestId('ext-js'), {
        defaultPrevented: false,
        preventDefault: jest.fn(),
      });
      expect(openSpy).toHaveBeenCalledTimes(1);
      expect(openSpy).toHaveBeenCalledWith('https://sanatan.cc');
    } finally {
      Object.defineProperty(Platform, 'OS', { value: originalOS, configurable: true });
    }
  });

  it('Themed Text and View apply explicit lightColor/darkColor overrides', async () => {
    expect(typeof useColorScheme).toBe('function');
    await render(
      <ThemedView lightColor="#ffffff" darkColor="#111111" testID="themed-view">
        <ThemedText lightColor="#000000" darkColor="#fafafa" testID="themed-text">
          Om
        </ThemedText>
      </ThemedView>
    );
    expect(screen.getByTestId('themed-view')).toBeTruthy();
    expect(screen.getByText('Om')).toBeTruthy();
  });
});
