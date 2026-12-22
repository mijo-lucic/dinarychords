import { Link, usePathname, type Href } from 'expo-router';
import { Image, Pressable, Text, View } from 'react-native';

import { artistsPath, catalogPath, searchPath } from '../features/catalog/catalog-paths';
import { useLocale } from '../localization/locale-provider';

const siteLogo = require('../../assets/logo.png');
const footerLink = 'min-h-11 justify-center rounded-md web:focus-visible:outline web:focus-visible:outline-2 web:focus-visible:outline-offset-2 web:focus-visible:outline-accent';

function FooterLink({ href, label }: { href: Href; label: string }) {
  const active = usePathname() === href;

  return (
    <Link href={href} asChild>
      <Pressable
        accessibilityRole="link"
        aria-current={active ? 'page' : undefined}
        className={`${footerLink} px-2.5 active:bg-accent-panel web:hover:bg-accent-panel`}
      >
        <Text className={`text-label font-semibold ${active ? 'text-accent' : 'text-ink'}`}>{label}</Text>
      </Pressable>
    </Link>
  );
}

export function SiteFooter({ expanded }: { expanded: boolean }) {
  const { messages } = useLocale();
  const width = expanded ? 'max-w-[1224px]' : 'max-w-[1040px]';
  const layout = expanded ? 'gap-x-8 gap-y-4 py-7 sm:py-9 md:flex-row md:items-center' : 'flex-row flex-wrap items-center gap-x-4 py-1';

  return (
    <View role="contentinfo" className="shrink-0 border-t border-line bg-panel">
      <View className={`mx-auto w-full px-5 sm:px-9 ${width}`}>
        <View className={`justify-between ${layout}`}>
          {expanded ? (
            <View className="min-w-0 shrink gap-1">
              <Link href="/" asChild>
                <Pressable
                  accessibilityRole="link"
                  accessibilityLabel="DinaricChords"
                  aria-current="page"
                  className={`${footerLink} flex-row items-center gap-2 self-start`}
                >
                  <Image
                    source={siteLogo}
                    defaultSource={siteLogo}
                    resizeMode="contain"
                    style={{ width: 42, height: 36 }}
                    aria-hidden
                  />
                  <Text className="text-section-title font-bold tracking-tight text-ink">
                    Dinaric<Text className="text-accent">Chords</Text>
                  </Text>
                </Pressable>
              </Link>
              <Text className="text-label text-muted">{messages.homeTitle}</Text>
            </View>
          ) : (
            <Link href="/" asChild>
              <Pressable accessibilityRole="link" className={`${footerLink} web:hover:underline`}>
                <Text className="text-caption text-muted">Developed by Mijo Lučić © DinaricChords</Text>
              </Pressable>
            </Link>
          )}

          <View role="navigation" aria-label={messages.footerNavigation} className="-ml-2.5 min-w-0 shrink flex-row flex-wrap md:justify-end">
            <FooterLink href={catalogPath} label={messages.catalog} />
            <FooterLink href={artistsPath} label={messages.artists} />
            <FooterLink href={searchPath} label={messages.search} />
            {expanded && <FooterLink href="/dodaj-pjesmu" label={messages.addSong} />}
          </View>
        </View>

        {expanded && (
          <View className="border-t border-line py-3">
            <Text className="text-caption text-muted">© DinaricChords</Text>
          </View>
        )}
      </View>
    </View>
  );
}
