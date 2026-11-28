import { colorScheme } from 'nativewind';

import { defaultTheme, type Theme } from './theme';

export function initializeTheme(): Theme {
  colorScheme.set(defaultTheme);
  return defaultTheme;
}

export function applyTheme(theme: Theme) {
  colorScheme.set(theme);
}
