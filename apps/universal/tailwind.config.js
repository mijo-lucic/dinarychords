module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        canvas: '#111923',
        panel: '#192430',
        edge: '#344451',
        ink: '#F6F3EA',
        muted: '#B5C0CC',
        accent: '#FFC681',
        'accent-panel': '#362F2A',
      },
    },
  },
};
