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
        <script dangerouslySetInnerHTML={{ __html: restoreTheme }} />
        <ScrollViewStyleReset />
      </head>
      <body style={{ backgroundColor: 'var(--theme-canvas)' }}>{children}</body>
    </html>
  );
}
