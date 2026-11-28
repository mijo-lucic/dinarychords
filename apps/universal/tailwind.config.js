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
    },
  },
  plugins: [({ addBase }) => addBase({
    ':root': { ...colorVariables(themeColors.light), colorScheme: 'light' },
    '.dark:root': { ...colorVariables(themeColors.dark), colorScheme: 'dark' },
  })],
};
