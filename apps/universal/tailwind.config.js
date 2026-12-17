const themeColors = require('./src/components/theme-colors.json');

function colorVariables(palette) {
  return Object.fromEntries(Object.entries(palette).map(([name, color]) => [`--theme-${name}`, color]));
}

module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  darkMode: 'class',
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: Object.fromEntries(Object.keys(themeColors.light).map((name) => [name, `var(--theme-${name})`])),
      fontSize: {
        'page-title': ['1.5rem', '1.75rem'],
        'section-title': ['1rem', '1.3125rem'],
        'subsection-title': ['0.8125rem', '1.0625rem'],
        body: ['0.875rem', '1.25rem'],
        label: ['0.8125rem', '1.125rem'],
        caption: ['0.75rem', '1rem'],
        value: ['1.125rem', '1.375rem'],
        reading: ['0.9375rem', '1.3125rem'],
        field: ['1rem', '1.375rem'],
      },
    },
  },
  plugins: [({ addBase }) => addBase({
    ':root': { ...colorVariables(themeColors.light), colorScheme: 'light' },
    '.dark:root': { ...colorVariables(themeColors.dark), colorScheme: 'dark' },
  })],
};
