import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { LiveArtistProfile } from '../features/artists/live-artist-profile';

export default function LiveArtistRoute() {
  const { slug } = useLocalSearchParams();
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);

  const artistSlug = hydrated && typeof slug === 'string' ? slug : undefined;
  return <LiveArtistProfile key={artistSlug} slug={artistSlug} waiting={!hydrated} live />;
}
