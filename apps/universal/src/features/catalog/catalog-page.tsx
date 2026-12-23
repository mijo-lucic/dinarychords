import { Link, useLocalSearchParams } from 'expo-router';
import Head from 'expo-router/head';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { listSongs, type SongPage } from '../../../../../packages/api-client/src/catalog';
import { PublicPage } from '../../components/public-page';
import { useLocale } from '../../localization/locale-provider';
import { useAccountCopy } from '../account/account-copy';
import { accountLinkClass } from '../account/account-ui';
import { catalogPath, findSnapshotSong, listSnapshotSongs, publicUrl, songPath } from './catalog';
import {
  CatalogFilterControls, catalogHref, matchesCatalogFilters, parseArtistFilter, parseArtistInitial, parseGenreFilter, type CatalogFilters,
} from './catalog-filters';
import { liveSongPath } from './catalog-paths';
import { SongListItem } from './song-list-item';

function CatalogList({ page, filters }: { page: number; filters: CatalogFilters }) {
  const { messages, formatInteger } = useLocale();
  const copy = useAccountCopy();
  const [live, setLive] = useState<SongPage>();
  const [failed, setFailed] = useState(false);
  const { artist, initial, genre } = filters;

  useEffect(() => {
    const controller = new AbortController();
    void listSongs({ page, artist: artist || undefined, initial: initial || undefined, genre: genre || undefined,
      exactGenre: genre ? true : undefined,
    }, {
      signal: controller.signal, credentials: 'omit', cache: 'no-store',
    }).then((response) => {
      if (controller.signal.aborted) return;
      if (response.status === 200) setLive(response.data);
      else setFailed(true);
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [artist, initial, genre, page]);

  const snapshotSongs = listSnapshotSongs();
  const songs = live ? live.items.map((song) => {
    const snapshot = findSnapshotSong(song.artistSlug, song.songSlug);
    return { ...song, path: snapshot?.originalKey ? songPath(song) : liveSongPath(song.id), key: snapshot?.originalKey };
  }) : (page === 1 ? snapshotSongs : [])
    .filter((song) => matchesCatalogFilters(song.artist, filters, song.genres))
    .map((song) => ({ ...song, path: song.originalKey || !song.id ? songPath(song) : liveSongPath(song.id), key: song.originalKey }));
  const noSongs = artist || initial || genre ? messages.catalogNoMatches : messages.noSongs;
  const emptyMessage = live || (failed && page === 1 && snapshotSongs.length > 0)
    ? noSongs : failed ? copy.catalogUnavailable : copy.loading;

  return <>
    {songs.length === 0 ? (
      <Text role="status" className="text-body text-muted">{emptyMessage}</Text>
    ) : (
      <View role="list" className="gap-2">
        {songs.map((song) => (
          <SongListItem key={`${song.artistSlug}/${song.songSlug}`} path={song.path} title={song.title}
            artist={song.artist} originalKey={song.key} detail={song.genres?.join(', ')} />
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
  const params = useLocalSearchParams<{ artist?: string; initial?: string; genre?: string; page?: string }>();
  const [hydrated, setHydrated] = useState(false);
  const artist = hydrated ? parseArtistFilter(params.artist) : '';
  const initial = hydrated ? parseArtistInitial(params.initial) : '';
  const genre = hydrated ? parseGenreFilter(params.genre) : '';
  const parsedPage = hydrated && typeof params.page === 'string' ? Number(params.page) : 1;
  const page = Number.isSafeInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const filters = { artist, initial, genre };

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

        <CatalogList key={JSON.stringify([artist, initial, genre, page])} page={page} filters={filters} />
      </View>
    </PublicPage>
  );
}
