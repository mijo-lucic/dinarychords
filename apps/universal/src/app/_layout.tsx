import '../../global.css';

import { Slot } from 'expo-router';

import { SiteLayout } from '../components/site-layout';
import { ThemeProvider } from '../components/theme-control';
import { AccountProvider } from '../features/account/account-provider';
import { LocaleProvider } from '../localization/locale-provider';

export default function RootLayout() {
  return (
    <LocaleProvider>
      <ThemeProvider>
        <AccountProvider>
          <SiteLayout>
            <Slot />
          </SiteLayout>
        </AccountProvider>
      </ThemeProvider>
    </LocaleProvider>
  );
}
