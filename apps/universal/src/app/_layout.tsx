import '../../global.css';

import { Slot } from 'expo-router';

import { ThemeProvider } from '../components/theme-control';

export default function RootLayout() {
  return (
    <ThemeProvider>
      <Slot />
    </ThemeProvider>
  );
}
