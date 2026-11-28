import Head from 'expo-router/head';
import { Text, View } from 'react-native';

import { PublicPage } from '../../components/public-page';
import { publicUrl, songPath, type PublicSong } from './catalog';
import { ChordViewer } from './chord-viewer';

export function SongPage({ song }: { song: PublicSong }) {
  const path = songPath(song);
  const url = publicUrl(path);
  const title = `${song.title} — akordi i tekst | DinaricChords`;
  const description = `Tekst i akordi za pjesmu „${song.title}” izvođača ${song.artist}.`;

  return (
    <PublicPage>
      <Head>
        <title>{title}</title>
        <meta name="description" content={description} />
        <link rel="canonical" href={url} />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:url" content={url} />
      </Head>

      <View className="mb-7 gap-2 sm:mb-9">
        <Text role="heading" aria-level={1} className="text-4xl font-bold leading-tight tracking-tight text-ink sm:text-6xl">
          {song.title}
        </Text>
        <Text className="text-lg text-muted sm:text-xl">{song.artist}</Text>
      </View>

      <ChordViewer key={path} chordPro={song.chordPro} />
    </PublicPage>
  );
}
