import { useLocalSearchParams } from 'expo-router';

import { SongNotFound } from '../../../components/song-not-found';
import { findPublicSong, listPublicSongs } from '../../../features/catalog/catalog';
import { SongPage } from '../../../features/catalog/song-page';

export async function generateStaticParams() {
  return listPublicSongs().map(({ artistSlug, songSlug }) => ({ artistSlug, songSlug }));
}

export default function SongRoute() {
  const { artistSlug, songSlug } = useLocalSearchParams();
  const song = typeof artistSlug === 'string' && typeof songSlug === 'string'
    ? findPublicSong(artistSlug, songSlug)
    : undefined;

  return song ? <SongPage song={song} /> : <SongNotFound />;
}
