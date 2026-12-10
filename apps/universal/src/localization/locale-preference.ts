import { getItem, setItem } from 'expo-secure-store';

import { defaultLocale, localeStorageKey, parseLocale, type Locale } from './locales';

export function readLocale(): Locale {
  try {
    return parseLocale(getItem(localeStorageKey));
  } catch {
    return defaultLocale;
  }
}

export function saveLocale(locale: Locale) {
  try {
    setItem(localeStorageKey, locale);
  } catch {
    // The current session can still use the selected locale.
  }
}

export function applyLocale(_locale: Locale) {}
