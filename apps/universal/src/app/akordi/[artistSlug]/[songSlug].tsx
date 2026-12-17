import { useLocalSearchParams } from 'expo-router';

import { listDemoSongs } from '../../../features/catalog/catalog';
import { LiveSong } from '../../../features/catalog/live-song-page';

export function generateStaticParams() {
  return listDemoSongs().map(({ artistSlug, songSlug }) => ({ artistSlug, songSlug }));
}

export default function SongRoute() {
  const { artistSlug, songSlug } = useLocalSearchParams();
  const artist = typeof artistSlug === 'string' ? artistSlug : undefined;
  const song = typeof songSlug === 'string' ? songSlug : undefined;
  return <LiveSong key={JSON.stringify([artist, song])} artistSlug={artist} songSlug={song} />;
}
