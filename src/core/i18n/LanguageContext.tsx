import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Language, Translations, TRANSLATIONS } from './translations';

export type CalendarSystem = 'purnimanta' | 'amanta';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  calendarSystem: CalendarSystem;
  setCalendarSystem: (sys: CalendarSystem) => void;
  t: (key: keyof Translations) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>('hi'); // Default Hindi for Indian users, 1-click toggle to EN
  const [calendarSystem, setCalendarSystemState] = useState<CalendarSystem>('purnimanta');
  const hasUserUpdatedLangRef = useRef(false);
  const hasUserUpdatedSysRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const savedLang = await AsyncStorage.getItem('sanatan_language');
        if (!cancelled && !hasUserUpdatedLangRef.current && (savedLang === 'en' || savedLang === 'hi')) {
          setLanguageState(savedLang as Language);
        }
        const savedSys = await AsyncStorage.getItem('sanatan_calendar_system');
        if (!cancelled && !hasUserUpdatedSysRef.current && (savedSys === 'purnimanta' || savedSys === 'amanta')) {
          setCalendarSystemState(savedSys as CalendarSystem);
        }
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const setLanguage = useCallback((lang: Language) => {
    hasUserUpdatedLangRef.current = true;
    setLanguageState(lang);
    AsyncStorage.setItem('sanatan_language', lang).catch(() => {});
  }, []);

  const setCalendarSystem = useCallback((sys: CalendarSystem) => {
    hasUserUpdatedSysRef.current = true;
    setCalendarSystemState(sys);
    AsyncStorage.setItem('sanatan_calendar_system', sys).catch(() => {});
  }, []);

  const t = useCallback(
    (key: keyof Translations): string => {
      return TRANSLATIONS[language]?.[key] || TRANSLATIONS.en[key] || String(key);
    },
    [language]
  );

  const contextValue = useMemo(
    () => ({
      language,
      setLanguage,
      calendarSystem,
      setCalendarSystem,
      t,
    }),
    [language, setLanguage, calendarSystem, setCalendarSystem, t]
  );

  return (
    <LanguageContext.Provider value={contextValue}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useOptionalLanguage(): LanguageContextType | undefined {
  return useContext(LanguageContext);
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}
