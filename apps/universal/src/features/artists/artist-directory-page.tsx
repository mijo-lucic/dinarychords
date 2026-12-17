import Head from 'expo-router/head';
import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';

import { PublicPage } from '../../components/public-page';
import { useLocale } from '../../localization/locale-provider';
import { matchesCatalogFilters, parseArtistFilter } from '../catalog/catalog-filters';
import { artistsPath, publicUrl } from '../catalog/catalog-paths';
import { ArtistCard } from './artist-card';
import { listPublicArtists } from './artist-catalog';

export default function ArtistDirectoryPage() {
  const { messages } = useLocale();
  const [query, setQuery] = useState('');
  const term = parseArtistFilter(query);
  const artists = listPublicArtists().filter(({ name }) => matchesCatalogFilters(name, { artist: term, initial: '' }));

  return (
    <PublicPage>
      <Head>
        <title>{`${messages.artists} | DinaricChords`}</title>
        <meta name="description" content={messages.artistsDescription} />
        <link rel="canonical" href={publicUrl(artistsPath)} />
      </Head>
      <View className="gap-4 sm:gap-5">
        <Text role="heading" aria-level={1} className="text-page-title font-bold tracking-tight text-ink">
          {messages.artists}
        </Text>
        <View accessibilityRole="search" className="w-full max-w-sm gap-2">
          <Text nativeID="artist-directory-search" className="text-label font-semibold text-ink">{messages.catalogArtistName}</Text>
          <TextInput
            aria-labelledby="artist-directory-search"
            accessibilityLabel={messages.catalogArtistName}
            autoCorrect={false}
            className="min-h-11 rounded-lg border border-edge bg-panel px-3 text-field text-ink web:focus-visible:outline web:focus-visible:outline-2 web:focus-visible:outline-offset-2 web:focus-visible:outline-accent"
            onChangeText={setQuery}
            value={query}
          />
        </View>
        {artists.length ? (
          <View role="list" className="gap-3 web:md:grid web:md:grid-cols-2">
            {artists.map((artist) => <ArtistCard key={artist.slug} artist={artist} />)}
          </View>
        ) : (
          <Text role="status" className="text-body text-muted">{messages.noArtistsFound}</Text>
        )}
      </View>
    </PublicPage>
  );
}
