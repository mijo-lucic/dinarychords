import Moon from 'lucide-react-native/icons/moon';
import Sun from 'lucide-react-native/icons/sun';
import { createContext, useContext, useEffect, useState, type PropsWithChildren } from 'react';
import { Pressable } from 'react-native';

import { useLocale } from '../localization/locale-provider';
import { defaultTheme, themeColors, type Theme } from './theme';
import { applyTheme, initializeTheme } from './theme-preference';

const ThemeContext = createContext<{ theme: Theme; toggleTheme: () => void } | null>(null);

export function ThemeProvider({ children }: PropsWithChildren) {
  const [theme, setTheme] = useState(defaultTheme);

  useEffect(() => {
    setTheme(initializeTheme());
  }, []);

  function toggleTheme() {
    const nextTheme = theme === 'light' ? 'dark' : 'light';
    applyTheme(nextTheme);
    setTheme(nextTheme);
  }

  return <ThemeContext.Provider value={{ theme, toggleTheme }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme requires ThemeProvider.');
  return context;
}

export function ThemeToggle() {
  const { messages } = useLocale();
  const { theme, toggleTheme } = useTheme();

  const isLight = theme === 'light';
  const Icon = isLight ? Moon : Sun;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={isLight ? messages.darkTheme : messages.lightTheme}
      onPress={toggleTheme}
      className="h-11 w-11 items-center justify-center rounded-md border border-edge bg-panel active:bg-accent-panel web:focus-visible:outline web:focus-visible:outline-2 web:focus-visible:outline-offset-2 web:focus-visible:outline-accent web:hover:border-accent"
    >
      <Icon aria-hidden color={themeColors[theme].accent} size={20} />
    </Pressable>
  );
}
