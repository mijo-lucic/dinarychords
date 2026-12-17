import { Link, useLocalSearchParams } from 'expo-router';
import Head from 'expo-router/head';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { listSongs, type SongPage } from '../../../../../packages/api-client/src/catalog';
import { PublicPage } from '../../components/public-page';
import { useLocale } from '../../localization/locale-provider';
import { useAccountCopy } from '../account/account-copy';
import { accountLinkClass } from '../account/account-ui';
import { catalogPath, findPublicSong, listPublicSongs, publicUrl, songPath } from './catalog';
import {
  CatalogFilterControls, catalogHref, matchesCatalogFilters, parseArtistFilter, parseArtistInitial, type CatalogFilters,
} from './catalog-filters';
import { liveSongPath } from './catalog-paths';

function CatalogList({ page, filters }: { page: number; filters: CatalogFilters }) {
  const { messages, formatInteger } = useLocale();
  const copy = useAccountCopy();
  const [live, setLive] = useState<SongPage>();
  const [failed, setFailed] = useState(false);
  const { artist, initial } = filters;

  useEffect(() => {
    const controller = new AbortController();
    void listSongs({ page, artist: artist || undefined, initial: initial || undefined }, {
      signal: controller.signal, credentials: 'omit', cache: 'no-store',
    }).then((response) => {
      if (controller.signal.aborted) return;
      if (response.status === 200) setLive(response.data);
      else setFailed(true);
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [artist, initial, page]);

  const snapshotSongs = listPublicSongs();
  const songs = live ? live.items.map((song) => {
    const snapshot = findPublicSong(song.artistSlug, song.songSlug);
    return { ...song, path: snapshot ? songPath(snapshot) : liveSongPath(song.id), key: snapshot?.originalKey };
  }) : (page === 1 ? snapshotSongs : [])
    .filter((song) => matchesCatalogFilters(song.artist, filters))
    .map((song) => ({ ...song, path: songPath(song), key: song.originalKey }));
  const noSongs = artist || initial ? messages.catalogNoMatches : messages.noSongs;
  const emptyMessage = live || (failed && page === 1 && snapshotSongs.length > 0)
    ? noSongs : failed ? copy.catalogUnavailable : copy.loading;

  return <>
    {songs.length === 0 ? (
      <Text role="status" className="text-body text-muted">{emptyMessage}</Text>
    ) : (
      <View role="list" className="gap-2">
        {songs.map((song) => (
          <View key={`${song.artistSlug}/${song.songSlug}`} role="listitem">
            <Link href={song.path} asChild>
              <Pressable accessibilityRole="link"
                className="flex-row items-center justify-between gap-4 rounded-xl border border-edge bg-panel px-4 py-2.5 active:bg-accent-panel sm:px-6 web:focus-visible:outline web:focus-visible:outline-2 web:focus-visible:outline-offset-2 web:focus-visible:outline-accent web:hover:border-accent">
                <View className="min-w-0 flex-1 gap-0.5">
                  <Text className="text-body font-semibold text-ink">{song.title}</Text>
                  <Text className="text-caption text-muted">{song.artist}</Text>
                </View>
                {song.key && <Text accessibilityLabel={messages.keyLabel(song.key)} className="rounded-md bg-accent-panel px-2.5 py-1.5 font-mono text-label font-semibold text-accent">
                  {song.key}
                </Text>}
              </Pressable>
            </Link>
          </View>
        ))}
      </View>
    )}
    {(page > 1 || live?.nextPage != null) && <View role="navigation" aria-label={messages.resultPages} className="flex-row flex-wrap items-center gap-4">
      {page > 1 && <Link href={catalogHref(filters, page - 1)} className={accountLinkClass}>{messages.previousPage}</Link>}
      <Text className="text-caption text-muted">{messages.pageNumber(formatInteger(page))}</Text>
      {live?.nextPage != null && <Link href={catalogHref(filters, live.nextPage)} className={accountLinkClass}>{messages.nextPage}</Link>}
    </View>}
  </>;
}

export default function CatalogPage() {
  const { messages } = useLocale();
  const params = useLocalSearchParams<{ artist?: string; initial?: string; page?: string }>();
  const [hydrated, setHydrated] = useState(false);
  const artist = hydrated ? parseArtistFilter(params.artist) : '';
  const initial = hydrated ? parseArtistInitial(params.initial) : '';
  const parsedPage = hydrated && typeof params.page === 'string' ? Number(params.page) : 1;
  const page = Number.isSafeInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const filters = { artist, initial };

  useEffect(() => {
    // The static export cannot render URL query parameters.
    setHydrated(true);
  }, []);

  return (
    <PublicPage>
      <Head>
        <title>{`${messages.catalog} | DinaricChords`}</title>
        <meta name="description" content={messages.catalogDescription} />
        <link rel="canonical" href={publicUrl(catalogPath)} />
      </Head>

      <View className="gap-4 sm:gap-5">
        <View className="gap-2">
          <Text role="heading" aria-level={1} className="text-page-title font-bold tracking-tight text-ink">
            {messages.catalog}
          </Text>
          <Text className="text-body text-muted">{messages.catalogIntro}</Text>
        </View>

        <CatalogFilterControls {...filters} />

        <CatalogList key={JSON.stringify([artist, initial, page])} page={page} filters={filters} />
      </View>
    </PublicPage>
  );
}
