import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

import { defaultTheme, themeColors, themeStorageKey } from '../components/theme';
import { defaultLocale } from '../localization/locales';

// Restore the saved theme before the browser paints the static page.
const restoreTheme = `
  try {
    if (localStorage.getItem(${JSON.stringify(themeStorageKey)}) === 'dark') {
      document.documentElement.classList.add('dark');
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', ${JSON.stringify(themeColors.dark.canvas)});
    }
  } catch {}
`;

export default function RootHtml({ children }: PropsWithChildren) {
  return (
    <html lang={defaultLocale} suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content={themeColors[defaultTheme].canvas} />
        <link rel="icon" href="/favicon.ico" />
        <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
        <link rel="manifest" href="/site.webmanifest" />
        <script dangerouslySetInnerHTML={{ __html: restoreTheme }} />
        <ScrollViewStyleReset />
      </head>
      <body style={{ backgroundColor: 'var(--theme-canvas)' }}>{children}</body>
    </html>
  );
}
