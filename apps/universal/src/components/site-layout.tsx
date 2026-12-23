import { Link, usePathname, type Href } from 'expo-router';
import ListMusic from 'lucide-react-native/icons/list-music';
import LogIn from 'lucide-react-native/icons/log-in';
import Menu from 'lucide-react-native/icons/menu';
import PanelLeftClose from 'lucide-react-native/icons/panel-left-close';
import PanelLeftOpen from 'lucide-react-native/icons/panel-left-open';
import Plus from 'lucide-react-native/icons/plus';
import Search from 'lucide-react-native/icons/search';
import UserRound from 'lucide-react-native/icons/user-round';
import UserRoundPlus from 'lucide-react-native/icons/user-round-plus';
import Users from 'lucide-react-native/icons/users';
import X from 'lucide-react-native/icons/x';
import { useCallback, useEffect, useState, type PropsWithChildren } from 'react';
import { Image, Platform, Pressable, ScrollView, Text, View } from 'react-native';

import { useAccountCopy } from '../features/account/account-copy';
import { useAccount } from '../features/account/account-provider';
import { browserSession } from '../features/account/browser-session';
import { artistsPath, catalogPath, searchPath } from '../features/catalog/catalog-paths';
import { LocaleControl } from '../localization/locale-control';
import { useLocale } from '../localization/locale-provider';
import { AccessibilityControl, SkipLink } from './accessibility-control';
import { MobileSidebar } from './mobile-sidebar';
import { themeColors } from './theme';
import { ThemeToggle, useTheme } from './theme-control';
import { focusStyle } from './ui-styles';

const siteLogo = require('../../assets/logo.png');
const toolbarButton = `h-11 min-w-11 flex-row items-center justify-center gap-2 rounded-lg active:bg-accent-panel web:hover:bg-accent-panel ${focusStyle}`;
const linkClass = `min-h-11 flex-row items-center gap-3 rounded-lg px-3 py-2.5 active:bg-accent-panel ${focusStyle}`;

function SidebarLink({ href, label, Icon, active, onSelect, fullPage }: {
  href: Href;
  label: string;
  Icon: typeof ListMusic;
  active?: boolean;
  onSelect?: () => void;
  fullPage?: boolean;
}) {
  const { theme } = useTheme();
  const openDocument = fullPage && Platform.OS === 'web' && typeof href === 'string';
  const link = (
    <Pressable
      {...(openDocument ? { href } : {})}
      accessibilityRole="link"
      aria-current={active ? 'page' : undefined}
      className={`${linkClass} ${active ? 'bg-accent-panel' : 'web:hover:bg-surface'}`}
    >
      <Icon aria-hidden color={active ? themeColors[theme].accent : themeColors[theme].muted} size={18} />
      <Text className={`min-w-0 shrink text-label font-semibold ${active ? 'text-accent' : 'text-ink'}`}>{label}</Text>
    </Pressable>
  );

  return openDocument ? link : <Link href={href} asChild onPress={onSelect}>{link}</Link>;
}

function SidebarLinks({ onSelect }: { onSelect?: () => void }) {
  const pathname = usePathname();
  const { messages } = useLocale();
  const { account } = useAccount();
  const copy = useAccountCopy();

  return (
    <View role="navigation" aria-label={messages.mainNavigation} className="gap-1">
      <SidebarLink href={catalogPath} label={messages.catalog} Icon={ListMusic} active={pathname === catalogPath} onSelect={onSelect} />
      <SidebarLink href={artistsPath} label={messages.artists} Icon={Users} active={pathname === artistsPath} onSelect={onSelect} />
      <SidebarLink href="/dodaj-pjesmu" label={messages.addSong} Icon={Plus} active={pathname === '/dodaj-pjesmu'} onSelect={onSelect} />
      <View className="mt-3 gap-1 border-t border-line pt-3">
        {account.status === 'signed-in' ? (
          <SidebarLink href="/racun" label={copy.account} Icon={UserRound} active={pathname === '/racun'} onSelect={onSelect} />
        ) : (
          <>
            <SidebarLink href={browserSession.loginUrl} label={copy.login} Icon={LogIn} fullPage />
            <SidebarLink href={browserSession.registerUrl} label={messages.createAccount} Icon={UserRoundPlus} fullPage />
          </>
        )}
      </View>
    </View>
  );
}

function Preferences() {
  return (
    <>
      <LocaleControl />
      <ThemeToggle />
    </>
  );
}

export function SiteLayout({ children }: PropsWithChildren) {
  const { messages } = useLocale();
  const { theme } = useTheme();
  const colors = themeColors[theme];
  const pathname = usePathname();
  const [desktopExpanded, setDesktopExpanded] = useState(true);
  const [mobileMenuPath, setMobileMenuPath] = useState<string | null>(null);
  const mobileOpen = mobileMenuPath === pathname;
  const DesktopToggleIcon = desktopExpanded ? PanelLeftClose : PanelLeftOpen;

  useEffect(() => {
    setMobileMenuPath((openPath) => openPath === pathname ? openPath : null);
  }, [pathname]);

  const closeMobileSidebar = useCallback(() => {
    setMobileMenuPath(null);
  }, []);

  return (
    <View className="flex-1 bg-canvas">
      <SkipLink />
      <View role="banner" className="z-10 flex-row items-center gap-2 border-b border-line bg-panel px-3 py-2 sm:gap-3 sm:px-5">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={mobileOpen ? messages.closeMenu : messages.openMenu}
          aria-expanded={mobileOpen}
          aria-controls="mobile-navigation"
          aria-haspopup="dialog"
          className={`${toolbarButton} bg-panel lg:hidden`}
          onPress={() => setMobileMenuPath(pathname)}
        >
          <Menu aria-hidden color={colors.accent} size={21} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={desktopExpanded ? messages.closeMenu : messages.openMenu}
          aria-expanded={desktopExpanded}
          aria-controls="desktop-navigation"
          className={`${toolbarButton} hidden bg-panel lg:flex`}
          onPress={() => setDesktopExpanded((expanded) => !expanded)}
        >
          <DesktopToggleIcon aria-hidden color={colors.accent} size={21} />
        </Pressable>
        <View className="min-w-0 flex-1 flex-row">
          <Link href="/" asChild>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="DinaricChords"
              className={`min-h-11 min-w-0 shrink flex-row items-center gap-1.5 rounded-lg sm:gap-2.5 ${focusStyle}`}
            >
              <Image
                source={siteLogo}
                defaultSource={siteLogo}
                resizeMode="contain"
                style={{ width: 42, height: 36, flexShrink: 0 }}
                aria-hidden
              />
              <Text numberOfLines={1} className="shrink text-section-title font-bold tracking-tight text-ink web:max-[359px]:hidden">
                Dinaric<Text className="text-accent">Chords</Text>
              </Text>
            </Pressable>
          </Link>
        </View>
        <Link href={searchPath} asChild>
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={messages.search}
            aria-current={pathname === searchPath ? 'page' : undefined}
            className={`${toolbarButton} sm:px-4 ${pathname === searchPath ? 'bg-accent-panel' : 'bg-surface'}`}
          >
            <Search aria-hidden color={colors.accent} size={20} />
            <Text className="hidden text-label font-semibold text-accent sm:flex">{messages.search}</Text>
          </Pressable>
        </Link>
        <AccessibilityControl />
        <View className="hidden flex-row items-center gap-2 lg:flex">
          <Preferences />
        </View>
      </View>

      <View className="min-h-0 flex-1 flex-row">
        <View nativeID="desktop-navigation" className={`hidden w-56 shrink-0 border-r border-line bg-panel ${desktopExpanded ? 'lg:flex' : ''}`}>
          <ScrollView className="flex-1" contentContainerClassName="px-3 py-5" keyboardShouldPersistTaps="handled">
            <SidebarLinks />
          </ScrollView>
        </View>
        <View className="min-w-0 flex-1">{children}</View>
      </View>

      <MobileSidebar open={mobileOpen} label={messages.mainNavigation} onClose={closeMobileSidebar}>
        <View className="flex-row items-center justify-between gap-3 px-4 pb-3 pt-2.5">
          <Text className="shrink text-section-title font-bold text-ink">{messages.mainNavigation}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={messages.closeMenu}
            className={toolbarButton}
            onPress={closeMobileSidebar}
          >
            <X aria-hidden color={colors.accent} size={20} />
          </Pressable>
        </View>
        <View className="px-3 pb-3">
          <SidebarLinks onSelect={closeMobileSidebar} />
        </View>
        <View className="mt-auto flex-row flex-wrap items-center gap-2 border-t border-line p-4">
          <Preferences />
        </View>
      </MobileSidebar>
    </View>
  );
}
