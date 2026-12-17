import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import Head from 'expo-router/head';
import { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { searchCatalog, type SearchHit, type SearchPage as SearchResponse } from '../../../../../packages/api-client/src/catalog';
import { PublicPage } from '../../components/public-page';
import { useLocale } from '../../localization/locale-provider';
import { findPublicArtist } from '../artists/artist-catalog';
import { findPublicSong } from './catalog';
import { artistPath, liveSongPath, searchPath, songPath } from './catalog-paths';

const maxQueryLength = 120;
const buttonClass = 'min-h-11 items-center justify-center rounded-lg border border-edge bg-panel px-4 active:bg-accent-panel web:focus-visible:outline web:focus-visible:outline-2 web:focus-visible:outline-offset-2 web:focus-visible:outline-accent web:hover:border-accent';
const linkClass = 'rounded text-accent web:focus-visible:outline web:focus-visible:outline-2 web:focus-visible:outline-offset-2 web:focus-visible:outline-accent web:hover:underline';

function searchHref(query: string, page = 1) {
  return { pathname: searchPath, params: { q: query, ...(page > 1 && { page: String(page) }) } } as const;
}

function SearchForm({ query }: { query: string }) {
  const { messages } = useLocale();
  const router = useRouter();
  const [input, setInput] = useState(query);

  function submit() {
    const term = input.trim();
    router.navigate(term ? searchHref(term) : searchPath);
  }

  return (
    <View className="gap-2">
      <Text nativeID="catalog-search-label" className="text-label font-semibold text-ink">{messages.searchInput}</Text>
      <View className="flex-row flex-wrap items-center gap-2">
        <TextInput
          aria-labelledby="catalog-search-label"
          accessibilityLabel={messages.searchInput}
          autoCapitalize="none"
          autoCorrect={false}
          className="min-h-11 min-w-44 flex-1 rounded-lg border border-edge bg-panel px-3 text-field text-ink web:focus-visible:outline web:focus-visible:outline-2 web:focus-visible:outline-offset-2 web:focus-visible:outline-accent"
          maxLength={maxQueryLength}
          onChangeText={setInput}
          onSubmitEditing={submit}
          returnKeyType="search"
          value={input}
        />
        <Pressable accessibilityRole="button" className={buttonClass} onPress={submit}>
          <Text className="text-label font-semibold text-accent">{messages.searchButton}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function SearchResult({ hit }: { hit: SearchHit }) {
  const { messages } = useLocale();
  const isSong = hit.kind === 'song';
  const { artistSlug, songSlug, hasPublicArrangement } = hit;
  const chordPath = isSong && hasPublicArrangement
    ? songSlug && findPublicSong(artistSlug, songSlug) ? songPath({ artistSlug, songSlug }) : liveSongPath(hit.id)
    : undefined;
  const resultPath = !isSong && findPublicArtist(artistSlug) ? artistPath(artistSlug) : chordPath;

  return (
    <View role="listitem" className="gap-1 rounded-xl border border-edge bg-panel px-4 py-2.5 sm:px-6">
      {resultPath ? (
        <Link href={resultPath} className={`${linkClass} self-start text-body font-semibold`}>{hit.title}</Link>
      ) : (
        <Text className="text-body font-semibold text-ink">{hit.title}</Text>
      )}
      <Text className="text-caption text-muted">{isSong ? hit.artist : messages.artist}</Text>
      {isSong && !chordPath && (
        <Text className="text-caption text-muted">
          {messages.chordsUnpublished}
        </Text>
      )}
    </View>
  );
}

type ResultsState = { status: 'loading' | 'error' | 'invalid' } | { status: 'ready'; results: SearchResponse };

function SearchResults({ query, page }: { query: string; page: number }) {
  const { messages, formatInteger } = useLocale();
  const [state, setState] = useState<ResultsState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    async function load() {
      try {
        const response = await searchCatalog({ q: query, page }, {
          signal,
          headers: { Accept: 'application/json' },
          credentials: 'omit',
          cache: 'no-store',
        });
        if (signal.aborted) return;

        if (response.status === 200) setState({ status: 'ready', results: response.data });
        else setState({ status: response.status === 400 ? 'invalid' : 'error' });
      } catch {
        if (!signal.aborted) setState({ status: 'error' });
      }
    }

    void load();
    return () => controller.abort();
  }, [attempt, page, query]);

  function retry() {
    setState({ status: 'loading' });
    setAttempt((current) => current + 1);
  }

  if (state.status === 'ready') {
    const { items, nextPage } = state.results;
    return (
      <View className="gap-4">
        <Text role="status" className="text-body text-muted">
          {items.length ? messages.searchResults(query) : messages.noSearchResults(query)}
        </Text>
        {items.length > 0 && (
          <View role="list" className="gap-2">
            {items.map((hit) => <SearchResult key={`${hit.kind}-${hit.id}`} hit={hit} />)}
          </View>
        )}
        {(page > 1 || nextPage !== null) && (
          <View role="navigation" aria-label={messages.resultPages} className="flex-row flex-wrap items-center gap-4">
            {page > 1 && <Link href={searchHref(query, page - 1)} className={`${linkClass} py-2 text-label`}>{messages.previousPage}</Link>}
            <Text className="text-caption text-muted">{messages.pageNumber(formatInteger(page))}</Text>
            {nextPage !== null && <Link href={searchHref(query, nextPage)} className={`${linkClass} py-2 text-label`}>{messages.nextPage}</Link>}
          </View>
        )}
      </View>
    );
  }

  if (state.status === 'error') {
    return (
      <View className="gap-2">
        <Text role="status" className="text-body text-muted">{messages.searchUnavailable}</Text>
        <Pressable accessibilityRole="button" className={`${buttonClass} self-start`} onPress={retry}>
          <Text className="text-label font-semibold text-accent">{messages.retry}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <Text role="status" className="text-body text-muted">
      {state.status === 'loading' ? messages.searching : messages.invalidSearch}
    </Text>
  );
}

export default function SearchPage() {
  const { messages, formatInteger } = useLocale();
  const params = useLocalSearchParams<{ q?: string; page?: string }>();
  const [hydrated, setHydrated] = useState(false);
  const query = hydrated && typeof params.q === 'string' ? params.q.trim() : '';
  const requestedPage = Number(params.page ?? 1);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;

  useEffect(() => {
    // Static export has no query string, so read it after the initial render.
    setHydrated(true);
  }, []);

  return (
    <PublicPage>
      <Head>
        <title>{`${messages.search} | DinaricChords`}</title>
        <meta name="robots" content="noindex,follow" />
      </Head>
      <View className="gap-4">
        <Text role="heading" aria-level={1} className="text-page-title font-bold tracking-tight text-ink">
          {messages.search}
        </Text>
        <SearchForm key={query} query={query} />
        {query !== '' && (query.length > maxQueryLength || query.includes('\0') ? (
          <Text role="status" className="text-body text-muted">{messages.searchLength(formatInteger(maxQueryLength))}</Text>
        ) : (
          <SearchResults key={JSON.stringify([query, page])} query={query} page={page} />
        ))}
      </View>
    </PublicPage>
  );
}
