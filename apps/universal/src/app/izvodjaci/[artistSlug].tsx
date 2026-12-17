import { useLocalSearchParams } from 'expo-router';

import { SongNotFound } from '../../components/song-not-found';
import { findPublicArtist, listPublicArtists } from '../../features/artists/artist-catalog';
import { ArtistProfilePage } from '../../features/artists/artist-profile-page';
import { artistsPath } from '../../features/catalog/catalog-paths';
import { useLocale } from '../../localization/locale-provider';

export function generateStaticParams() {
  return listPublicArtists().map(({ slug }) => ({ artistSlug: slug }));
}

export default function ArtistProfileRoute() {
  const { messages } = useLocale();
  const { artistSlug } = useLocalSearchParams();
  const artist = typeof artistSlug === 'string' ? findPublicArtist(artistSlug) : undefined;

  return artist
    ? <ArtistProfilePage artist={artist} />
    : <SongNotFound href={artistsPath} label={messages.artists} />;
}
