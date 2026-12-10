import { defaultLocale, localeStorageKey, parseLocale, type Locale } from './locales';

export function readLocale(): Locale {
  try {
    return parseLocale(window.localStorage.getItem(localeStorageKey));
  } catch {
    return defaultLocale;
  }
}

export function saveLocale(locale: Locale) {
  try {
    window.localStorage.setItem(localeStorageKey, locale);
  } catch {
    // The current page can still use the selected locale.
  }
}

export function applyLocale(locale: Locale) {
  document.documentElement.lang = locale;
}
