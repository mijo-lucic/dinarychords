import themeColors from './theme-colors.json';

export { themeColors };
export type Theme = keyof typeof themeColors;
export const defaultTheme: Theme = 'light';
export const themeStorageKey = 'dinaricchords.theme';
