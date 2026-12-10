import { bsCyrillic } from './bs-cyrl';
import { bs } from './bs-latn';
import { en, type Messages } from './en';
import { hr } from './hr';
import { srCyrillic } from './sr-cyrl';
import { sr } from './sr-latn';

type Script = 'latin' | 'cyrillic';

export const locales = {
  'bs-Latn': { language: 'bs', script: 'latin', name: 'Bosanski', messages: bs },
  'bs-Cyrl': { language: 'bs', script: 'cyrillic', name: 'Босански', messages: bsCyrillic },
  hr: { language: 'hr', script: 'latin', name: 'Hrvatski', messages: hr },
  'sr-Latn': { language: 'sr', script: 'latin', name: 'Srpski', messages: sr },
  'sr-Cyrl': { language: 'sr', script: 'cyrillic', name: 'Српски', messages: srCyrillic },
  en: { language: 'en', script: 'latin', name: 'English', messages: en },
} as const satisfies Record<string, { language: string; script: Script; name: string; messages: Messages }>;

export type Locale = keyof typeof locales;
export const defaultLocale: Locale = 'bs-Latn';
export const localeStorageKey = 'dinaricchords.locale';
const localeCodes = Object.keys(locales) as Locale[];

export function parseLocale(value: string | null): Locale {
  return value && Object.hasOwn(locales, value) ? value as Locale : defaultLocale;
}

export function localeChoices(locale: Locale) {
  const { language } = locales[locale];
  return {
    languages: localeCodes
      .filter((code) => locales[code].script === 'latin')
      .map((code) => locales[code].language === language ? locale : code),
    scripts: localeCodes.filter((code) => locales[code].language === language),
  };
}
