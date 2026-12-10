import '../../global.css';

import { Slot } from 'expo-router';

import { ThemeProvider } from '../components/theme-control';
import { LocaleProvider } from '../localization/locale-provider';

export default function RootLayout() {
  return (
    <LocaleProvider>
      <ThemeProvider>
        <Slot />
      </ThemeProvider>
    </LocaleProvider>
  );
}
