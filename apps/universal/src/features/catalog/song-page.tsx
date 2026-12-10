import Head from 'expo-router/head';
import { Text, View } from 'react-native';

import { PublicPage } from '../../components/public-page';
import { useLocale } from '../../localization/locale-provider';
import { publicUrl, songPath, type PublicSong } from './catalog';
import { ChordViewer } from './chord-viewer';

export function SongPage({ song, live = false }: { song: PublicSong; live?: boolean }) {
  const { messages } = useLocale();
  const path = songPath(song);
  const url = publicUrl(path);
  const title = `${messages.songTitle(song.title)} | DinaricChords`;
  const description = messages.songDescription(song.title, song.artist);

  return (
    <PublicPage>
      <Head>
        <title>{title}</title>
        <meta name="description" content={description} />
        {live ? <meta name="robots" content="noindex,follow" /> : <link rel="canonical" href={url} />}
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        {!live && <meta property="og:url" content={url} />}
      </Head>

      <View className="mb-7 gap-2 sm:mb-9">
        <Text role="heading" aria-level={1} className="text-4xl font-bold leading-tight tracking-tight text-ink sm:text-6xl">
          {song.title}
        </Text>
        <Text className="text-lg text-muted sm:text-xl">{song.artist}</Text>
      </View>

      <ChordViewer key={path} {...song} />
    </PublicPage>
  );
}
