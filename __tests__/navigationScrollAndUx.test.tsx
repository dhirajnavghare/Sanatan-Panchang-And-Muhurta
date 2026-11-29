import React, { useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Alert,
  FlatList,
  PixelRatio,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ExpoRouter from 'expo-router';
import { render, screen, fireEvent, act, waitFor, cleanup } from '@testing-library/react-native';
import { LanguageProvider, useLanguage } from '@/src/core/i18n/LanguageContext';
import { TourProvider, useTour } from '@/src/services/appTourContext';
import { useTourScroll } from '@/src/hooks/useTourScroll';
import CommunityScreen from '@/app/(tabs)/community';
import FestivalsScreen from '@/app/(tabs)/festivals';
import MuhurtaScreen from '@/app/(tabs)/muhurta';
import PrayersScreen from '@/app/(tabs)/prayers';

describe('Navigation Architecture, Active-Tab Scroll-to-Top & UX State Preservation', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  afterEach(async () => {
    await cleanup();
    (ExpoRouter.useNavigation as jest.Mock).mockReset();
    (ExpoRouter.useNavigation as jest.Mock).mockReturnValue(undefined);
    globalThis.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  describe('useTourScroll Active-Tab Tap-to-Scroll-to-Top Behavior', () => {
    function createMockNavigation(initialFocused = true) {
      let focused = initialFocused;
      const listeners: Record<string, Set<(event: { defaultPrevented?: boolean }) => void>> = {};
      return {
        setFocused: (next: boolean) => {
          focused = next;
        },
        isFocused: () => focused,
        addListener: (eventName: string, cb: (event: { defaultPrevented?: boolean }) => void) => {
          if (!listeners[eventName]) listeners[eventName] = new Set();
          listeners[eventName].add(cb);
          return () => {
            listeners[eventName].delete(cb);
          };
        },
        emitTabPress: (defaultPrevented = false) => {
          listeners.tabPress?.forEach((cb) => cb({ defaultPrevented }));
        },
        emitFocus: () => {
          focused = true;
          listeners.focus?.forEach((cb) => cb({}));
        },
        getParent: () => undefined,
      };
    }

    it('scrolls to top on active-tab press ONLY when scrolled down, and no-ops at y=0', async () => {
      const mockNav = createMockNavigation(true);
      (ExpoRouter.useNavigation as jest.Mock).mockReturnValue(mockNav);
      const reduceMotionSpy = jest
        .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
        .mockResolvedValue(false);

      const scrollToSpy = jest.fn();

      function ScrollHarness() {
        const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
        const { onScroll } = useTourScroll('/(tabs)', scrollRef);

        React.useEffect(() => {
          if (scrollRef.current) {
            (scrollRef.current as any).scrollTo = scrollToSpy;
          }
        }, []);

        return (
          <ScrollView ref={scrollRef} testID="harness-scroll" onScroll={onScroll}>
            <View style={{ height: 2000 }} />
          </ScrollView>
        );
      }

      await render(
        <LanguageProvider>
          <TourProvider>
            <ScrollHarness />
          </TourProvider>
        </LanguageProvider>
      );

      // 1. At top (y = 0): active-tab press MUST be a strict no-op (no jump, no animation, no reset)
      await act(async () => {
        mockNav.emitTabPress();
        await new Promise((r) => setTimeout(r, 30));
      });
      expect(scrollToSpy).not.toHaveBeenCalled();

      // 2. Scrolled down (y = 420): active-tab press scrolls smoothly to top
      await fireEvent.scroll(screen.getByTestId('harness-scroll'), {
        nativeEvent: {
          contentOffset: { x: 0, y: 420 },
          contentSize: { width: 390, height: 2000 },
          layoutMeasurement: { width: 390, height: 700 },
        },
      });
      await act(async () => {
        mockNav.emitTabPress();
        await new Promise((r) => setTimeout(r, 30));
      });
      expect(scrollToSpy).toHaveBeenCalledTimes(1);
      expect(scrollToSpy).toHaveBeenCalledWith({ y: 0, animated: true });

      // 3. Repeated active-tab press while now back at top: must NOT re-trigger scroll
      await act(async () => {
        mockNav.emitTabPress();
        await new Promise((r) => setTimeout(r, 30));
      });
      expect(scrollToSpy).toHaveBeenCalledTimes(1);

      reduceMotionSpy.mockRestore();
    });

    it('scrolls FlatList to offset 0, respects Reduce Motion, and skips unfocused/defaultPrevented/tour-locked states', async () => {
      const mockNav = createMockNavigation(false);
      (ExpoRouter.useNavigation as jest.Mock).mockReturnValue(mockNav);
      const reduceMotionSpy = jest
        .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
        .mockResolvedValue(true);

      const scrollToOffsetSpy = jest.fn();
      const onActiveTabResetSpy = jest.fn(() => false);

      function FlatListHarness() {
        const listRef = useRef<FlatList<{ id: string }>>(null);
        const { startTour } = useTour();
        const { onScroll } = useTourScroll('/(tabs)/festivals', listRef, {
          onActiveTabReset: onActiveTabResetSpy,
        });

        React.useEffect(() => {
          if (listRef.current) {
            (listRef.current as any).scrollToOffset = scrollToOffsetSpy;
          }
        }, []);

        return (
          <View>
            <TouchableOpacity testID="lock-tour-btn" onPress={() => void startTour(0)}>
              <Text>Lock Tour</Text>
            </TouchableOpacity>
            <FlatList
              ref={listRef}
              testID="harness-flatlist"
              data={[{ id: '1' }]}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => <Text>{item.id}</Text>}
              onScroll={onScroll}
            />
          </View>
        );
      }

      await render(
        <LanguageProvider>
          <TourProvider>
            <FlatListHarness />
          </TourProvider>
        </LanguageProvider>
      );

      await fireEvent.scroll(screen.getByTestId('harness-flatlist'), {
        nativeEvent: {
          contentOffset: { x: 0, y: 600 },
          contentSize: { width: 390, height: 2200 },
          layoutMeasurement: { width: 390, height: 700 },
        },
      });

      // Unfocused tab -> ignored
      await act(async () => {
        mockNav.emitTabPress();
        await new Promise((r) => setTimeout(r, 30));
      });
      expect(scrollToOffsetSpy).not.toHaveBeenCalled();

      // Focused tab with defaultPrevented -> ignored
      mockNav.setFocused(true);
      await act(async () => {
        mockNav.emitTabPress(true);
        await new Promise((r) => setTimeout(r, 30));
      });
      expect(scrollToOffsetSpy).not.toHaveBeenCalled();

      // Focused tab -> calls scrollToOffset({ offset: 0, animated: false }) due to Reduce Motion
      await act(async () => {
        mockNav.emitTabPress(false);
        await new Promise((r) => setTimeout(r, 30));
      });
      expect(onActiveTabResetSpy).toHaveBeenCalledTimes(1);
      expect(scrollToOffsetSpy).toHaveBeenCalledWith({ offset: 0, animated: false });

      // While non-try interactive tour is active -> stray tabPress must not hijack scroll
      scrollToOffsetSpy.mockClear();
      await fireEvent.press(screen.getByTestId('lock-tour-btn'));
      await fireEvent.scroll(screen.getByTestId('harness-flatlist'), {
        nativeEvent: {
          contentOffset: { x: 0, y: 300 },
          contentSize: { width: 390, height: 2200 },
          layoutMeasurement: { width: 390, height: 700 },
        },
      });
      await act(async () => {
        mockNav.emitTabPress(false);
        await new Promise((r) => setTimeout(r, 30));
      });
      expect(scrollToOffsetSpy).not.toHaveBeenCalled();

      reduceMotionSpy.mockRestore();
    });

    it('lets nested sub-view reset intercept active tab press cleanly when returning from an inner state', async () => {
      const mockNav = createMockNavigation(true);
      (ExpoRouter.useNavigation as jest.Mock).mockReturnValue(mockNav);
      const scrollToSpy = jest.fn();

      function NestedStateHarness() {
        const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
        const [inSubView, setInSubView] = useState(true);
        const { onScroll } = useTourScroll('/(tabs)/more', scrollRef, {
          onActiveTabReset: () => {
            if (inSubView) {
              setInSubView(false);
              return true;
            }
            return false;
          },
        });

        React.useEffect(() => {
          if (scrollRef.current) {
            (scrollRef.current as any).scrollTo = scrollToSpy;
          }
        }, []);

        return (
          <View>
            <Text testID="nested-flag">{inSubView ? 'nested' : 'root'}</Text>
            <ScrollView ref={scrollRef} testID="nested-scroll" onScroll={onScroll} />
          </View>
        );
      }

      await render(
        <LanguageProvider>
          <TourProvider>
            <NestedStateHarness />
          </TourProvider>
        </LanguageProvider>
      );

      expect(screen.getByTestId('nested-flag').props.children).toBe('nested');
      await act(async () => {
        mockNav.emitTabPress();
        await new Promise((r) => setTimeout(r, 30));
      });
      expect(screen.getByTestId('nested-flag').props.children).toBe('root');
      expect(scrollToSpy).not.toHaveBeenCalled();
    });

    it('scrolls back to top when switching into a previously scrolled tab via focus event', async () => {
      const mockNav = createMockNavigation(false);
      (ExpoRouter.useNavigation as jest.Mock).mockReturnValue(mockNav);
      const scrollToSpy = jest.fn();

      function FocusScrollHarness() {
        const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
        const { onScroll } = useTourScroll('/(tabs)/settings', scrollRef);

        React.useEffect(() => {
          if (scrollRef.current) {
            (scrollRef.current as any).scrollTo = scrollToSpy;
          }
        }, []);

        return (
          <ScrollView ref={scrollRef} testID="focus-scroll" onScroll={onScroll}>
            <View style={{ height: 2000 }} />
          </ScrollView>
        );
      }

      await render(
        <LanguageProvider>
          <TourProvider>
            <FocusScrollHarness />
          </TourProvider>
        </LanguageProvider>
      );

      // Focus when at top -> no-op
      await act(async () => {
        mockNav.emitFocus();
        await new Promise((r) => setTimeout(r, 30));
      });
      expect(scrollToSpy).not.toHaveBeenCalled();

      // Simulate previous scroll down, then switching back to this tab
      await fireEvent.scroll(screen.getByTestId('focus-scroll'), {
        nativeEvent: {
          contentOffset: { x: 0, y: 520 },
          contentSize: { width: 390, height: 2000 },
          layoutMeasurement: { width: 390, height: 700 },
        },
      });
      await act(async () => {
        mockNav.emitFocus();
        await new Promise((r) => setTimeout(r, 30));
      });
      expect(scrollToSpy).toHaveBeenCalledTimes(1);
      expect(scrollToSpy).toHaveBeenCalledWith({ y: 0, animated: true });
    });
  });

  describe('Community API Caching & No-Refetch on Language Switch', () => {
    it('fetches changelog and contributors once on mount without refetching when toggling Hindi/English', async () => {
      let changelogFetchCount = 0;
      let contributorsFetchCount = 0;
      globalThis.fetch = jest.fn().mockImplementation(async (url: string) => {
        if (String(url).includes('changelog')) {
          changelogFetchCount += 1;
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              releases_count: 1,
              changelog: [
                {
                  id: 1,
                  title: 'v1.0.0 Production Release',
                  description: 'Full Panchang and Muhurta engine',
                  completed_at: '2026-11-28T00:00:00Z',
                },
              ],
            }),
          };
        }
        contributorsFetchCount += 1;
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            total_contributors: 1,
            contributors: [
              {
                id: 1,
                user_id: 1,
                name: 'Sanatan Maintainer',
                role_in_project: 'Lead',
                joined_at: '2025-01-01T00:00:00Z',
                contributions: {
                  stories_assigned: 5,
                  stories_completed: 5,
                  story_points_completed: 15,
                  issues_assigned: 2,
                  issues_resolved: 2,
                  issues_reported: 1,
                },
              },
            ],
          }),
        };
      });

      function CommunityWithLanguageSwitch() {
        const { language, setLanguage } = useLanguage();
        return (
          <View style={{ flex: 1 }}>
            <TouchableOpacity
              testID="toggle-lang-test-btn"
              onPress={() => setLanguage(language === 'hi' ? 'en' : 'hi')}
            >
              <Text>Toggle Language</Text>
            </TouchableOpacity>
            <CommunityScreen />
          </View>
        );
      }

      await render(
        <LanguageProvider>
          <TourProvider>
            <CommunityWithLanguageSwitch />
          </TourProvider>
        </LanguageProvider>
      );

      await waitFor(() => {
        expect(screen.getByText('v1.0.0 Production Release')).toBeTruthy();
      });
      expect(changelogFetchCount).toBe(1);
      expect(contributorsFetchCount).toBe(1);

      // Type feedback draft, toggle language twice, and confirm ZERO redundant API refetches & draft stays intact
      await fireEvent.press(screen.getByTestId('community-segment-feedback'));
      await fireEvent.changeText(screen.getByTestId('feedback-message-input'), 'Draft review text');

      await fireEvent.press(screen.getByTestId('toggle-lang-test-btn'));
      await fireEvent.press(screen.getByTestId('toggle-lang-test-btn'));

      expect(changelogFetchCount).toBe(1);
      expect(contributorsFetchCount).toBe(1);
      expect(screen.getByTestId('feedback-message-input').props.value).toBe('Draft review text');
    });
  });

  describe('Zero-Flash Search, Fixed Filter Header & Age-Friendly Large-Font Legibility', () => {
    it('keeps festival search/year/category controls pinned above FlatList and avoids empty flash while typing', async () => {
      await render(
        <LanguageProvider>
          <TourProvider>
            <FestivalsScreen />
          </TourProvider>
        </LanguageProvider>
      );

      await act(async () => {
        await new Promise((r) => setTimeout(r, 80));
      });

      const initialItems = screen.getAllByTestId(/^fest-expand-/);
      expect(initialItems.length).toBeGreaterThan(5);

      // Typing on warm year cache updates synchronously with zero loading indicator flash
      await fireEvent.changeText(screen.getByTestId('festival-search-input'), 'Ekadashi');
      expect(screen.queryByTestId('loading-indicator')).toBeNull();
      expect(screen.getAllByTestId(/^fest-expand-/).length).toBeGreaterThan(0);

      // Switching category chip updates immediately without losing search bar
      await fireEvent.press(screen.getByTestId('category-chip-vrat'));
      expect(screen.queryByTestId('loading-indicator')).toBeNull();
      expect(screen.getByTestId('festival-search-input').props.value).toBe('Ekadashi');
    });

    it('keeps existing Muhurta cards rendered without blank-list collapse when switching Optimal vs Good or Days', async () => {
      await render(
        <LanguageProvider>
          <TourProvider>
            <MuhurtaScreen />
          </TourProvider>
        </LanguageProvider>
      );

      await act(async () => {
        await new Promise((r) => setTimeout(r, 80));
      });

      expect(screen.queryByTestId('loading-indicator')).toBeNull();

      await fireEvent.press(screen.getByTestId('suitability-pill-Optimal'));
      // Must NOT flash LoadingIndicator on filter switch once initial results loaded
      expect(screen.queryByTestId('loading-indicator')).toBeNull();

      await act(async () => {
        await new Promise((r) => setTimeout(r, 80));
      });

      await fireEvent.press(screen.getByTestId('days-pill-90'));
      expect(screen.queryByTestId('loading-indicator')).toBeNull();
    });

    it('renders Prayers Japa Mala hints and reset control at senior-friendly legibility under 1.5x font scale', async () => {
      const fontSpy = jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(1.5);
      await render(
        <LanguageProvider>
          <TourProvider>
            <PrayersScreen />
          </TourProvider>
        </LanguageProvider>
      );

      const resetBtn = screen.getByTestId('japa-reset-btn');
      const resetStyle = Array.isArray(resetBtn.props.style)
        ? Object.assign({}, ...resetBtn.props.style)
        : resetBtn.props.style;
      expect(resetStyle.minHeight).toBeGreaterThanOrEqual(34);
      fontSpy.mockRestore();
    });
  });
});
