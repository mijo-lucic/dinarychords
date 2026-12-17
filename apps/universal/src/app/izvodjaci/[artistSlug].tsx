import { useLocalSearchParams } from 'expo-router';

import { listPublicArtists } from '../../features/artists/artist-catalog';
import { LiveArtistProfile } from '../../features/artists/live-artist-profile';

export function generateStaticParams() {
  return listPublicArtists().map(({ slug }) => ({ artistSlug: slug }));
}

export default function ArtistProfileRoute() {
  const { artistSlug } = useLocalSearchParams();
  const slug = typeof artistSlug === 'string' ? artistSlug : undefined;
  return <LiveArtistProfile key={slug} slug={slug} />;
}
