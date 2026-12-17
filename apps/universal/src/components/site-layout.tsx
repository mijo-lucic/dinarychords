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
import { Image, Pressable, ScrollView, Text, View } from 'react-native';

import { useAccountCopy } from '../features/account/account-copy';
import { useAccount } from '../features/account/account-provider';
import { browserSession } from '../features/account/browser-session';
import { artistsPath, catalogPath, searchPath } from '../features/catalog/catalog-paths';
import { LocaleControl } from '../localization/locale-control';
import { useLocale } from '../localization/locale-provider';
import { MobileSidebar } from './mobile-sidebar';
import { themeColors } from './theme';
import { ThemeToggle, useTheme } from './theme-control';

const siteLogo = require('../../assets/logo.png');
const focusClass = 'web:focus-visible:outline web:focus-visible:outline-2 web:focus-visible:outline-offset-2 web:focus-visible:outline-accent';
const toolbarButton = `h-11 min-w-11 flex-row items-center justify-center gap-2 rounded-lg border border-edge active:bg-accent-panel web:hover:border-accent ${focusClass}`;
const linkClass = `min-h-11 flex-row items-center gap-3 rounded-lg px-3 py-2.5 active:bg-accent-panel web:hover:bg-accent-panel ${focusClass}`;

function SidebarLink({ href, label, Icon, active, onSelect }: {
  href: Href;
  label: string;
  Icon: typeof ListMusic;
  active?: boolean;
  onSelect?: () => void;
}) {
  const { theme } = useTheme();

  return (
    <Link href={href} asChild onPress={onSelect}>
      <Pressable
        accessibilityRole="link"
        aria-current={active ? 'page' : undefined}
        className={`${linkClass} ${active ? 'bg-accent-panel' : ''}`}
      >
        <Icon aria-hidden color={themeColors[theme].accent} size={19} />
        <Text className={`min-w-0 shrink text-label font-semibold ${active ? 'text-accent' : 'text-ink'}`}>{label}</Text>
      </Pressable>
    </Link>
  );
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
      <View className="mt-2 gap-1 border-t border-edge pt-3">
        {account.status === 'signed-in' ? (
          <SidebarLink href="/racun" label={copy.account} Icon={UserRound} active={pathname === '/racun'} onSelect={onSelect} />
        ) : (
          <>
            <SidebarLink href={browserSession.loginUrl} label={copy.login} Icon={LogIn} onSelect={onSelect} />
            <SidebarLink href={browserSession.registerUrl} label={messages.createAccount} Icon={UserRoundPlus} onSelect={onSelect} />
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
      <View role="banner" className="flex-row items-center gap-2 border-b border-edge px-3 py-1.5 sm:gap-3 sm:px-6">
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
              className={`min-h-11 min-w-0 shrink flex-row items-center gap-1.5 rounded sm:gap-2.5 ${focusClass}`}
            >
              <Image
                source={siteLogo}
                defaultSource={siteLogo}
                resizeMode="contain"
                style={{ width: 42, height: 36, flexShrink: 0 }}
                aria-hidden
              />
              <Text numberOfLines={1} className="shrink text-section-title font-bold tracking-tight text-ink">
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
            className={`${toolbarButton} sm:px-3 ${pathname === searchPath ? 'bg-accent-panel' : 'bg-panel'}`}
          >
            <Search aria-hidden color={colors.accent} size={20} />
            <Text className="hidden text-label font-semibold text-accent sm:flex">{messages.search}</Text>
          </Pressable>
        </Link>
        <View className="hidden flex-row items-center gap-2 lg:flex">
          <Preferences />
        </View>
      </View>

      <View className="min-h-0 flex-1 flex-row">
        <View nativeID="desktop-navigation" className={`hidden w-56 shrink-0 border-r border-edge bg-panel ${desktopExpanded ? 'lg:flex' : ''}`}>
          <ScrollView className="flex-1" contentContainerClassName="p-3" keyboardShouldPersistTaps="handled">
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
        <View className="mt-auto flex-row flex-wrap items-center gap-2 border-t border-edge p-4">
          <Preferences />
        </View>
      </MobileSidebar>
    </View>
  );
}
