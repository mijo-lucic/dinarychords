const themeColors = require('./src/components/theme-colors.json');

function colorVariables(palette) {
  return Object.fromEntries(Object.entries(palette).map(([name, color]) => [`--theme-${name}`, color]));
}

const isWeb = !process.env.NATIVEWIND_OS || process.env.NATIVEWIND_OS === 'web';

function textSize(size, lineHeight) {
  return isWeb
    ? [size, lineHeight].map((value) => `calc(${value} * var(--text-scale, 1))`)
    : [size, lineHeight];
}

module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  darkMode: 'class',
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: Object.fromEntries(Object.keys(themeColors.light).map((name) => [name, `var(--theme-${name})`])),
      fontSize: {
        'page-title': textSize('1.5rem', '1.75rem'),
        'section-title': textSize('1rem', '1.3125rem'),
        'subsection-title': textSize('0.8125rem', '1.0625rem'),
        body: textSize('0.875rem', '1.25rem'),
        label: textSize('0.8125rem', '1.125rem'),
        caption: textSize('0.75rem', '1rem'),
        value: textSize('1.125rem', '1.375rem'),
        reading: textSize('0.9375rem', '1.3125rem'),
        field: textSize('1rem', '1.375rem'),
      },
    },
  },
  plugins: [({ addBase }) => addBase({
    ':root': { ...colorVariables(themeColors.light), colorScheme: 'light' },
    '.dark:root': { ...colorVariables(themeColors.dark), colorScheme: 'dark' },
  })],
};
