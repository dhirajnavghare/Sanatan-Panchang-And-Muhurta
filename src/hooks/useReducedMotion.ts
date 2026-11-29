import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * Tracks the OS reduced-motion preference so interactive micro-animations degrade gracefully.
 */
export function useReducedMotion(): boolean {
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let mounted = true;
    if (typeof AccessibilityInfo?.isReduceMotionEnabled === 'function') {
      const pending = AccessibilityInfo.isReduceMotionEnabled();
      if (pending && typeof pending.then === 'function') {
        pending
          .then((enabled) => {
            if (mounted) setReduceMotion(Boolean(enabled));
          })
          .catch(() => {});
      }
    }

    const sub =
      typeof AccessibilityInfo?.addEventListener === 'function'
        ? AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
            if (mounted) setReduceMotion(Boolean(enabled));
          })
        : null;

    return () => {
      mounted = false;
      sub?.remove?.();
    };
  }, []);

  return reduceMotion;
}
