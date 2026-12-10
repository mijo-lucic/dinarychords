import { Link } from 'expo-router';
import Head from 'expo-router/head';
import { Pressable, Text, View } from 'react-native';

import { PublicPage } from '../../components/public-page';
import { useLocale } from '../../localization/locale-provider';
import { catalogPath, listPublicSongs, publicUrl, songPath } from './catalog';

export default function CatalogPage() {
  const { messages } = useLocale();
  const songs = listPublicSongs();

  return (
    <PublicPage>
      <Head>
        <title>{`${messages.catalog} | DinaricChords`}</title>
        <meta name="description" content={messages.catalogDescription} />
        <link rel="canonical" href={publicUrl(catalogPath)} />
      </Head>

      <View className="mb-7 gap-2 sm:mb-9">
        <Text role="heading" aria-level={1} className="text-4xl font-bold leading-tight tracking-tight text-ink sm:text-6xl">
          {messages.songs}
        </Text>
        <Text className="text-base text-muted sm:text-lg">{messages.catalogIntro}</Text>
      </View>

      {songs.length === 0 ? (
        <Text className="text-muted">{messages.noSongs}</Text>
      ) : (
        <View role="list" className="gap-3">
          {songs.map((song) => {
            const path = songPath(song);
            return (
              <View key={path} role="listitem">
                <Link href={path} asChild>
                  <Pressable
                    accessibilityRole="link"
                    className="flex-row items-center justify-between gap-4 rounded-xl border border-edge bg-panel px-4 py-4 active:bg-accent-panel sm:px-6 web:focus-visible:outline web:focus-visible:outline-2 web:focus-visible:outline-offset-2 web:focus-visible:outline-accent web:hover:border-accent"
                  >
                    <View className="min-w-0 flex-1 gap-1">
                      <Text className="text-lg font-semibold text-ink sm:text-xl">{song.title}</Text>
                      <Text className="text-sm text-muted">{song.artist}</Text>
                    </View>
                    <Text accessibilityLabel={messages.keyLabel(song.originalKey)} className="rounded-md bg-accent-panel px-2.5 py-1.5 font-mono text-sm font-semibold text-accent">
                      {song.originalKey}
                    </Text>
                  </Pressable>
                </Link>
              </View>
            );
          })}
        </View>
      )}
    </PublicPage>
  );
}
