export const textSizes = ['100', '125', '150'] as const;
export type TextSize = typeof textSizes[number];
export const defaultTextSize: TextSize = '100';
export const textSizeStorageKey = 'dinaricchords.textSize';
export const contrastStorageKey = 'dinaricchords.highContrast';
export const mainContentId = 'main-content';
