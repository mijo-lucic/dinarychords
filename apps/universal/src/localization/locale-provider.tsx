import { createContext, useContext, useEffect, useState, type PropsWithChildren } from 'react';

import type { Messages } from './en';
import { applyLocale, readLocale, saveLocale } from './locale-preference';
import { defaultLocale, locales, type Locale } from './locales';

const LocaleContext = createContext<{
  locale: Locale;
  messages: Messages;
  formatInteger: (value: number) => string;
  selectLocale: (locale: Locale) => void;
} | null>(null);

export function LocaleProvider({ children }: PropsWithChildren) {
  const [locale, setLocale] = useState<Locale>(defaultLocale);

  function formatInteger(value: number) {
    // Keep grouping identical when a browser has different locale data from the static build.
    return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, locale === 'en' ? ',' : '.');
  }

  useEffect(() => {
    const saved = readLocale();
    setLocale(saved);
    applyLocale(saved);
  }, []);

  function selectLocale(nextLocale: Locale) {
    setLocale(nextLocale);
    applyLocale(nextLocale);
    saveLocale(nextLocale);
  }

  return (
    <LocaleContext.Provider value={{ locale, messages: locales[locale].messages, formatInteger, selectLocale }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale() {
  const context = useContext(LocaleContext);
  if (!context) throw new Error('useLocale requires LocaleProvider.');
  return context;
}
