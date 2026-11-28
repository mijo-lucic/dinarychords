import { defaultTheme, themeColors, themeStorageKey, type Theme } from './theme';

export function initializeTheme(): Theme {
  return document.documentElement.classList.contains('dark') ? 'dark' : defaultTheme;
}

export function applyTheme(theme: Theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', themeColors[theme].canvas);

  try {
    window.localStorage.setItem(themeStorageKey, theme);
  } catch {
    // The current page can still use the selected theme when storage is unavailable.
  }
}
