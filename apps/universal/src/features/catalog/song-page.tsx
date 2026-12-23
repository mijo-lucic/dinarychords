import { Link } from 'expo-router';
import Head from 'expo-router/head';
import { Text, View } from 'react-native';

import { PublicPage } from '../../components/public-page';
import { useLocale } from '../../localization/locale-provider';
import { artistHref } from '../artists/artist-catalog';
import { publicUrl, songPath, type PublicSong } from './catalog';
import { ChordViewer } from './chord-viewer';
import { SongGenres } from './song-genres';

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

      <View className="mb-2 gap-0.5 sm:mb-4">
        <Text role="heading" aria-level={1} className="text-page-title font-bold tracking-tight text-ink">
          {song.title}
        </Text>
        <Link href={artistHref(song.artistSlug)} className="min-h-11 self-start rounded py-2.5 text-body font-semibold text-accent web:focus-visible:outline web:focus-visible:outline-2 web:focus-visible:outline-offset-2 web:focus-visible:outline-accent web:hover:underline">
          {song.artist}
        </Link>
        <SongGenres genres={song.genres} />
      </View>

      <ChordViewer key={path} {...song} />
    </PublicPage>
  );
}
