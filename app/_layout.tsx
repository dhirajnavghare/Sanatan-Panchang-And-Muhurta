import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import 'react-native-reanimated';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useColorScheme } from '@/components/useColorScheme';
import { LanguageProvider } from '@/src/core/i18n/LanguageContext';
import { runStartupDiagnostics } from '@/src/services/startupDiagnostics';
import { preloadSacredAudio } from '@/src/services/sacredAudio';
import { TourProvider } from '@/src/services/appTourContext';
import { InteractiveTourOverlay } from '@/src/components/InteractiveTourOverlay';
import { ContextualHelpModal } from '@/src/components/ContextualHelpModal';

export {
  ErrorBoundary,
} from 'expo-router';

export const unstable_settings = {
  anchor: '(tabs)',
};

// Prevent splash screen auto-hiding with safety catch
SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
    ...Ionicons.font,
  });
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    if (loaded || error) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [loaded, error]);

  // Safety fallback: allow ample time for mobile font engine before forcing ready
  useEffect(() => {
    if (loaded || error) return undefined;
    const timer = setTimeout(() => {
      setTimedOut(true);
      SplashScreen.hideAsync().catch(() => {});
    }, 3500);
    return () => clearTimeout(timer);
  }, [loaded, error]);

  // Automated System Health & Invariant Verification at Startup (dev builds only to keep prod startup fast)
  useEffect(() => {
    preloadSacredAudio();
    if (__DEV__) {
      runStartupDiagnostics().catch((err) => {
        console.warn('[Sanatan Diagnostics] Diagnostics run failure:', err);
      });
    }
  }, []);

  if (!loaded && !error && !timedOut) {
    return null;
  }

  return (
    <LanguageProvider>
      <TourProvider>
        <RootLayoutNav />
        <InteractiveTourOverlay />
        <ContextualHelpModal />
      </TourProvider>
    </LanguageProvider>
  );
}

function RootLayoutNav() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="modal" options={{ presentation: 'modal' }} />
      </Stack>
    </ThemeProvider>
  );
}
