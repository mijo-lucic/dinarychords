import Head from 'expo-router/head';
import { useEffect, useState } from 'react';
import { Text, TextInput, View } from 'react-native';

import { listArtists, type ArtistPage } from '../../../../../packages/api-client/src/catalog';
import { PublicPage } from '../../components/public-page';
import { useLocale } from '../../localization/locale-provider';
import { matchesCatalogFilters, parseArtistFilter } from '../catalog/catalog-filters';
import { artistsPath, publicUrl } from '../catalog/catalog-paths';
import { ArtistCard } from './artist-card';
import { listPublicArtists } from './artist-catalog';
import { ArtistPagination } from './artist-pagination';

type DirectoryState = { status: 'loading' | 'error' } | { status: 'ready'; result: ArtistPage };

function ArtistResults({ name }: { name: string }) {
  const { messages } = useLocale();
  const copy = useAccountCopy();
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<DirectoryState>({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const timer = setTimeout(() => {
      void listArtists({ name: name || undefined, page }, { signal, credentials: 'omit', cache: 'no-store' })
        .then((response) => {
          if (!signal.aborted) setState(response.status === 200
            ? { status: 'ready', result: response.data } : { status: 'error' });
        }).catch(() => {
          if (!signal.aborted) setState({ status: 'error' });
        });
    }, name ? 250 : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [attempt, name, page]);

  if (state.status === 'error' && !hasDemoCatalog) {
    return <View className="gap-2">
      <Text role="status" className="text-body text-muted">{copy.catalogUnavailable}</Text>
      <AccountButton label={messages.retry} onPress={() => {
        setState({ status: 'loading' });
        setAttempt((value) => value + 1);
      }} />
    </View>;
  }

  const snapshot = page === 1 && (!name || hasDemoCatalog)
    ? listPublicArtists().filter(({ name: artist }) => matchesCatalogFilters(artist, { artist: name, initial: '' })) : [];
  const artists = state.status === 'ready' ? state.result.items : snapshot;
  return <>
    {artists.length ? (
      <View role="list" className="gap-3 web:md:grid web:md:grid-cols-2">
        {artists.map((artist) => <ArtistCard key={artist.slug} artist={artist} />)}
      </View>
    ) : (
      <Text role="status" className="text-body text-muted">
        {state.status === 'loading' ? copy.loading : messages.noArtistsFound}
      </Text>
    )}
    {state.status === 'ready' && <ArtistPagination page={page} nextPage={state.result.nextPage} onChange={(next) => {
      setState({ status: 'loading' });
      setPage(next);
    }} />}
  </>;
}

export default function ArtistDirectoryPage() {
  const { messages } = useLocale();
  const [query, setQuery] = useState('');
  const term = parseArtistFilter(query);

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
        <ArtistResults key={term} name={term} />
      </View>
    </PublicPage>
  );
}
import { useAccountCopy } from '../account/account-copy';
import { AccountButton } from '../account/account-ui';
import { hasDemoCatalog } from '../catalog/catalog';
