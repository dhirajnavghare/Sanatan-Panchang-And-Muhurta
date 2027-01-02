import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import {
  AccessibilityInfo,
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { useFocusEffect, useNavigation } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTour } from '../services/appTourContext';
import { SpotlightRect, TourTabRoute } from '../types/tour';

interface ScrollableContainer {
  scrollTo?: (options: { y?: number; x?: number; animated?: boolean }) => void;
  scrollToOffset?: (options: { offset: number; animated?: boolean }) => void;
  getScrollResponder?: () => ScrollableContainer | null | undefined;
}

interface UseTourScrollOptions {
  /**
   * Optional handler run when tapping the already-active bottom tab while scrolled
   * at the top (or inside a nested sub-view). Return true to indicate a nested view
   * was reset/popped so scroll reset can be skipped or handled cleanly.
   */
  onActiveTabReset?: () => boolean | void;
}

interface TabPressNavigationLike {
  isFocused?: () => boolean;
  addListener?: (eventName: string, cb: (event: { defaultPrevented?: boolean }) => void) => () => void;
  getParent?: () => TabPressNavigationLike | undefined;
}

/**
 * Coordinates vertical ScrollView / FlatList scrolling, tab focus notification,
 * active-tab tap-to-scroll-to-top, and post-scroll re-measurement with the tour overlay.
 */
export function useTourScroll<T extends ScrollableContainer>(
  tabRoute: TourTabRoute,
  scrollRef: React.RefObject<T | null>,
  options?: UseTourScrollOptions
) {
  const {
    registerScrollContainer,
    requestActiveTargetMeasure,
    notifyTabFocused,
    isInteractiveTourActive,
    isTryModeActive,
  } = useTour();
  const navigation = useNavigation() as unknown as TabPressNavigationLike | undefined;
  const { height: winHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const scrollYRef = useRef(0);
  const contentHeightRef = useRef(0);
  const viewportHeightRef = useRef(0);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const expectingPostScrollMeasureRef = useRef(false);
  const reduceMotionRef = useRef(false);
  const verticalMeasureRafRef = useRef<number | null>(null);
  const tourStateRef = useRef({
    isInteractiveTourActive,
    isTryModeActive,
  });
  const onActiveTabResetRef = useRef(options?.onActiveTabReset);

  useLayoutEffect(() => {
    tourStateRef.current = { isInteractiveTourActive, isTryModeActive };
  }, [isInteractiveTourActive, isTryModeActive]);

  useLayoutEffect(() => {
    onActiveTabResetRef.current = options?.onActiveTabReset;
  }, [options?.onActiveTabReset]);

  useEffect(() => {
    let mounted = true;
    Promise.resolve(AccessibilityInfo.isReduceMotionEnabled?.())
      .then((enabled) => {
        if (mounted) reduceMotionRef.current = Boolean(enabled);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const flushPostScrollMeasure = useCallback(() => {
    if (settleTimerRef.current) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    if (expectingPostScrollMeasureRef.current) {
      expectingPostScrollMeasureRef.current = false;
      if (verticalMeasureRafRef.current !== null) cancelAnimationFrame(verticalMeasureRafRef.current);
      verticalMeasureRafRef.current = requestAnimationFrame(() => {
        verticalMeasureRafRef.current = null;
        requestActiveTargetMeasure(tabRoute, false);
      });
    }
  }, [requestActiveTargetMeasure, tabRoute]);

  const scheduleSettleMeasure = useCallback(
    (delayMs = 90) => {
      if (settleTimerRef.current) {
        clearTimeout(settleTimerRef.current);
      }
      settleTimerRef.current = setTimeout(flushPostScrollMeasure, delayMs);
    },
    [flushPostScrollMeasure]
  );

  useEffect(() => {
    return () => {
      if (settleTimerRef.current) {
        clearTimeout(settleTimerRef.current);
      }
      if (verticalMeasureRafRef.current !== null) {
        cancelAnimationFrame(verticalMeasureRafRef.current);
      }
    };
  }, []);

  // Re-measure immediately whenever tab screen gains navigation focus during active tour
  useFocusEffect(
    useCallback(() => {
      notifyTabFocused(tabRoute);
    }, [notifyTabFocused, tabRoute])
  );

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const nativeEvent = event.nativeEvent;
      scrollYRef.current = nativeEvent.contentOffset.y;
      if (nativeEvent.contentSize?.height) {
        contentHeightRef.current = nativeEvent.contentSize.height;
      }
      if (nativeEvent.layoutMeasurement?.height) {
        viewportHeightRef.current = nativeEvent.layoutMeasurement.height;
      }
      if (expectingPostScrollMeasureRef.current) {
        scheduleSettleMeasure(60);
      }
    },
    [scheduleSettleMeasure]
  );

  const onContentSizeChange = useCallback((_width: number, height: number) => {
    contentHeightRef.current = height;
    const effectiveViewport = viewportHeightRef.current;
    if (effectiveViewport > 0) {
      const maxY = Math.max(0, height - effectiveViewport);
      if (scrollYRef.current > maxY) {
        scrollYRef.current = maxY;
      }
    }
  }, []);

  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const height = event.nativeEvent.layout.height;
    if (height > 0) {
      viewportHeightRef.current = height;
      if (contentHeightRef.current > 0) {
        const maxY = Math.max(0, contentHeightRef.current - height);
        if (scrollYRef.current > maxY) {
          scrollYRef.current = maxY;
        }
      }
    }
  }, []);

  const resetScrollOffset = useCallback(() => {
    scrollYRef.current = 0;
    expectingPostScrollMeasureRef.current = false;
    if (settleTimerRef.current) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
  }, []);

  const scrollToTop = useCallback(
    (animated = !reduceMotionRef.current): boolean => {
      if (scrollYRef.current <= 6) {
        return false;
      }
      const current = scrollRef.current;
      const node: ScrollableContainer | null = !current
        ? null
        : typeof current.scrollTo === 'function' || typeof current.scrollToOffset === 'function'
          ? current
          : typeof current.getScrollResponder === 'function'
            ? (current.getScrollResponder() ?? null)
            : current;
      if (!node) return false;

      if (typeof node.scrollToOffset === 'function') {
        node.scrollToOffset({ offset: 0, animated });
      } else if (typeof node.scrollTo === 'function') {
        node.scrollTo({ y: 0, animated });
      } else {
        return false;
      }
      scrollYRef.current = 0;
      return true;
    },
    [scrollRef]
  );

  // Scroll back to top both when switching into a previously scrolled tab ('focus')
  // and when tapping the already-active tab ('tabPress'); no-ops when already at top.
  useEffect(() => {
    if (!navigation?.addListener) return undefined;

    let rafId: number | null = null;
    let focusRafId: number | null = null;

    const handleTabPress = (event: { defaultPrevented?: boolean }) => {
      if (!navigation.isFocused?.()) return;

      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
      rafId = requestAnimationFrame(() => {
        rafId = null;
        if (event?.defaultPrevented) return;
        const { isInteractiveTourActive: active, isTryModeActive: tryMode } = tourStateRef.current;
        if (active && !tryMode) return;
        if (onActiveTabResetRef.current?.() === true) return;
        scrollToTop(!reduceMotionRef.current);
      });
    };

    const handleFocus = () => {
      if (focusRafId !== null) {
        cancelAnimationFrame(focusRafId);
      }
      focusRafId = requestAnimationFrame(() => {
        focusRafId = null;
        const { isInteractiveTourActive: active, isTryModeActive: tryMode } = tourStateRef.current;
        if (active && !tryMode) return;
        scrollToTop(!reduceMotionRef.current);
      });
    };

    const unsubscribers: (() => void)[] = [
      navigation.addListener('focus', handleFocus),
    ];
    let currentNav: TabPressNavigationLike | undefined = navigation;
    while (currentNav?.addListener) {
      unsubscribers.push(currentNav.addListener('tabPress', handleTabPress));
      currentNav = currentNav.getParent?.();
    }

    return () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
      if (focusRafId !== null) {
        cancelAnimationFrame(focusRafId);
      }
      unsubscribers.forEach((unsubscribe) => unsubscribe());
    };
  }, [navigation, scrollToTop]);

  useEffect(() => {
    return registerScrollContainer(tabRoute, (rect: SpotlightRect) => {
      const node = scrollRef.current;
      if (!node) return false;

      const topSafe =
        tabRoute === '/(tabs)'
          ? Math.max((insets.top || 0) + 6, Platform.OS === 'ios' ? 48 : 32)
          : Math.max((insets.top || 0) + 52, 84);
      const bottomChrome = (insets.bottom || 0) + (Platform.OS === 'ios' ? 66 : 68);
      // Reserve comfortable space below or above so target & tooltip fit without colliding
      const minTooltipReserve = Math.max(250, Math.round(winHeight * 0.35));
      const safeBottom = Math.max(
        topSafe + 120,
        Math.min(winHeight - bottomChrome - minTooltipReserve, Math.round(winHeight * 0.56))
      );

      const isAlreadyVisible =
        rect.y >= topSafe &&
        (rect.y + rect.height <= safeBottom ||
          (rect.height > safeBottom - topSafe && rect.y <= topSafe + 24));

      if (isAlreadyVisible) {
        return false;
      }

      const maxScrollableHeight = Math.max(0, winHeight - bottomChrome - topSafe);
      const desiredY =
        rect.height > maxScrollableHeight * 0.45
          ? topSafe + 8
          : Math.max(topSafe + 10, Math.round(winHeight * 0.2));

      const rawOffset = Math.round(scrollYRef.current + (rect.y - desiredY));
      const effectiveViewport =
        viewportHeightRef.current > 0
          ? viewportHeightRef.current
          : Math.max(0, winHeight - bottomChrome - topSafe);
      // Only bound against content height once measured; expand floor if newly rendered content grew below fold
      const observedContentHeight =
        contentHeightRef.current > 0
          ? Math.max(contentHeightRef.current, scrollYRef.current + rect.y + rect.height + 16)
          : 0;
      const maxScrollY =
        observedContentHeight > 0 && effectiveViewport > 0
          ? Math.max(0, observedContentHeight - effectiveViewport)
          : Number.POSITIVE_INFINITY;
      const nextOffset = Math.min(maxScrollY, Math.max(0, rawOffset));

      if (Math.abs(nextOffset - scrollYRef.current) < 4) {
        return false;
      }

      expectingPostScrollMeasureRef.current = true;

      if ('scrollTo' in node && typeof node.scrollTo === 'function') {
        node.scrollTo({ y: nextOffset, animated: true });
      } else if ('scrollToOffset' in node && typeof node.scrollToOffset === 'function') {
        node.scrollToOffset({ offset: nextOffset, animated: true });
      }
      scrollYRef.current = nextOffset;
      scheduleSettleMeasure(280);
      return true;
    });
  }, [tabRoute, scrollRef, registerScrollContainer, winHeight, insets.top, insets.bottom, scheduleSettleMeasure]);

  return {
    onScroll,
    onMomentumScrollEnd: flushPostScrollMeasure,
    onScrollEndDrag: flushPostScrollMeasure,
    onContentSizeChange,
    onLayout,
    resetScrollOffset,
    scrollToTop,
    scrollYRef,
  };
}

/**
 * Coordinates horizontal ScrollView / FlatList strips (e.g. category chips, segment tabs)
 * so horizontally clipped tour targets automatically scroll into full horizontal view.
 */
export function useTourHorizontalScroll<T extends ScrollableContainer>(
  tabRoute: TourTabRoute,
  scrollRef: React.RefObject<T | null>,
  targetIds?: readonly string[]
) {
  const {
    registerScrollContainer,
    requestActiveTargetMeasure,
  } = useTour();
  const { width: winWidth } = useWindowDimensions();
  const scrollXRef = useRef(0);
  const contentWidthRef = useRef(0);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const measureRafRef = useRef<number | null>(null);
  const expectingPostScrollMeasureRef = useRef(false);
  const targetIdsRef = useRef(targetIds);

  useLayoutEffect(() => {
    targetIdsRef.current = targetIds;
  }, [targetIds]);

  const flushHorizontalMeasure = useCallback(() => {
    if (settleTimerRef.current) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    if (expectingPostScrollMeasureRef.current) {
      expectingPostScrollMeasureRef.current = false;
      if (measureRafRef.current !== null) cancelAnimationFrame(measureRafRef.current);
      measureRafRef.current = requestAnimationFrame(() => {
        measureRafRef.current = null;
        requestActiveTargetMeasure(tabRoute, false);
      });
    }
  }, [requestActiveTargetMeasure, tabRoute]);

  const scheduleHorizontalSettle = useCallback(
    (delayMs = 90) => {
      if (settleTimerRef.current) {
        clearTimeout(settleTimerRef.current);
      }
      settleTimerRef.current = setTimeout(flushHorizontalMeasure, delayMs);
    },
    [flushHorizontalMeasure]
  );

  useEffect(() => {
    return () => {
      if (settleTimerRef.current) {
        clearTimeout(settleTimerRef.current);
      }
      if (measureRafRef.current !== null) {
        cancelAnimationFrame(measureRafRef.current);
      }
    };
  }, []);

  const onHorizontalScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      scrollXRef.current = event.nativeEvent.contentOffset.x;
      if (event.nativeEvent.contentSize?.width) {
        contentWidthRef.current = event.nativeEvent.contentSize.width;
      }
      if (expectingPostScrollMeasureRef.current) {
        scheduleHorizontalSettle(60);
      }
    },
    [scheduleHorizontalSettle]
  );

  const onHorizontalContentSizeChange = useCallback(
    (width: number) => {
      contentWidthRef.current = width;
      if (width <= winWidth) {
        scrollXRef.current = 0;
      } else {
        const maxX = Math.max(0, width - winWidth);
        if (scrollXRef.current > maxX) {
          scrollXRef.current = maxX;
        }
      }
    },
    [winWidth]
  );

  useEffect(() => {
    return registerScrollContainer(tabRoute, (rect: SpotlightRect) => {
      const node = scrollRef.current;
      if (!node) return false;

      const allowList = targetIdsRef.current;
      if (allowList && allowList.length > 0) {
        if (!rect.targetId || !allowList.includes(rect.targetId)) {
          return false;
        }
      }

      if (rect.width >= winWidth * 0.78) {
        return false;
      }

      const margin = 8;
      const clippedLeft = rect.x < margin;
      const clippedRight = rect.x + rect.width > winWidth - margin;

      if (!clippedLeft && !clippedRight) {
        return false;
      }

      const rawX = Math.round(scrollXRef.current + (rect.x - 24));
      const maxX =
        contentWidthRef.current > 0
          ? Math.max(0, contentWidthRef.current - winWidth)
          : Number.POSITIVE_INFINITY;
      const nextX = Math.min(maxX, Math.max(0, rawX));

      if (Math.abs(nextX - scrollXRef.current) < 4) {
        return false;
      }

      expectingPostScrollMeasureRef.current = true;

      if ('scrollTo' in node && typeof node.scrollTo === 'function') {
        node.scrollTo({ x: nextX, animated: true });
      } else if ('scrollToOffset' in node && typeof node.scrollToOffset === 'function') {
        node.scrollToOffset({ offset: nextX, animated: true });
      }
      scrollXRef.current = nextX;
      scheduleHorizontalSettle(240);

      return true;
    });
  }, [
    tabRoute,
    scrollRef,
    registerScrollContainer,
    winWidth,
    scheduleHorizontalSettle,
  ]);

  return {
    onHorizontalScroll,
    onHorizontalMomentumScrollEnd: flushHorizontalMeasure,
    onHorizontalScrollEndDrag: flushHorizontalMeasure,
    onHorizontalContentSizeChange,
    scrollXRef,
  };
}
