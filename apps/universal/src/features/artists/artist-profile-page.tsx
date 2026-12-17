import { Link } from 'expo-router';
import Head from 'expo-router/head';
import ArrowLeft from 'lucide-react-native/icons/arrow-left';
import { Pressable, Text, View } from 'react-native';

import { PublicPage } from '../../components/public-page';
import { themeColors } from '../../components/theme';
import { useTheme } from '../../components/theme-control';
import { useLocale } from '../../localization/locale-provider';
import { artistPath, artistsPath, publicUrl, songPath } from '../catalog/catalog-paths';
import { SongListItem } from '../catalog/song-list-item';
import { ArtistMonogram, ArtistSongCount } from './artist-card';
import type { ArtistSong, PublicArtist } from './artist-catalog';
import { ArtistPagination } from './artist-pagination';

function ArtistHeader({ artist }: { artist: PublicArtist }) {
  return (
    <View className="flex-row items-center gap-4 rounded-2xl border border-edge bg-panel p-4 sm:gap-5 sm:p-6">
      <ArtistMonogram name={artist.name} large />
      <View className="min-w-0 flex-1 gap-1">
        <Text role="heading" aria-level={1} className="text-page-title font-bold tracking-tight text-ink">{artist.name}</Text>
        <ArtistSongCount count={artist.songCount} />
      </View>
    </View>
  );
}

export function ArtistProfilePage({ artist, songs, live, page = 1, nextPage = null, onPageChange }: {
  artist: PublicArtist;
  songs: readonly ArtistSong[];
  live: boolean;
  page?: number;
  nextPage?: number | null;
  onPageChange?: (page: number) => void;
}) {
  const { messages } = useLocale();
  const { theme } = useTheme();
  const title = `${artist.name} | DinaricChords`;
  const description = messages.artistProfileDescription(artist.name);
  const url = publicUrl(artistPath(artist.slug));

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
      <View className="gap-4 sm:gap-5">
        <Link href={artistsPath} asChild>
          <Pressable accessibilityRole="link" className="min-h-11 flex-row items-center gap-2 self-start rounded-md pr-2 web:focus-visible:outline web:focus-visible:outline-2 web:focus-visible:outline-offset-2 web:focus-visible:outline-accent web:hover:bg-accent-panel">
            <ArrowLeft aria-hidden size={18} color={themeColors[theme].accent} />
            <Text className="text-label font-semibold text-accent">{messages.artists}</Text>
          </Pressable>
        </Link>
        <ArtistHeader artist={artist} />
        <View role="region" aria-labelledby="artist-songs" className="gap-2">
          <Text nativeID="artist-songs" role="heading" aria-level={2} className="text-section-title font-bold text-ink">
            {messages.songs}
          </Text>
          {songs.length ? (
            <View role="list" className="gap-2">
              {songs.map((song) => {
                const path = song.originalKey ? songPath(song) : undefined;
                return <SongListItem key={song.songSlug} path={path} title={song.title} originalKey={song.originalKey ?? undefined}
                  detail={path ? undefined : messages.chordsUnpublished} />;
              })}
            </View>
          ) : (
            <Text className="text-body text-muted">{messages.noSongs}</Text>
          )}
          {onPageChange && <ArtistPagination page={page} nextPage={nextPage} onChange={onPageChange} />}
        </View>
      </View>
    </PublicPage>
  );
}
