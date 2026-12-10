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
import { liveSongPath } from './catalog-paths';

function pageHref(page: number) {
  return page === 1 ? catalogPath : { pathname: catalogPath, params: { page: String(page) } } as const;
}

function CatalogList({ page }: { page: number }) {
  const { messages, formatInteger } = useLocale();
  const copy = useAccountCopy();
  const [live, setLive] = useState<SongPage>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void listSongs({ page }, { signal: controller.signal, credentials: 'omit', cache: 'no-store' }).then((response) => {
      if (controller.signal.aborted) return;
      if (response.status === 200) setLive(response.data);
      else setFailed(true);
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [page]);

  const songs = live ? live.items.map((song) => {
    const snapshot = findPublicSong(song.artistSlug, song.songSlug);
    return { ...song, path: snapshot ? songPath(snapshot) : liveSongPath(song.id), key: snapshot?.originalKey };
  }) : (page === 1 ? listPublicSongs() : []).map((song) => ({ ...song, path: songPath(song), key: song.originalKey }));

  return <>
    {songs.length === 0 ? (
      <Text role="status" className="text-muted">{live ? messages.noSongs : failed ? copy.catalogUnavailable : copy.loading}</Text>
    ) : (
      <View role="list" className="gap-3">
        {songs.map((song) => (
          <View key={`${song.artistSlug}/${song.songSlug}`} role="listitem">
            <Link href={song.path} asChild>
              <Pressable accessibilityRole="link"
                className="flex-row items-center justify-between gap-4 rounded-xl border border-edge bg-panel px-4 py-4 active:bg-accent-panel sm:px-6 web:focus-visible:outline web:focus-visible:outline-2 web:focus-visible:outline-offset-2 web:focus-visible:outline-accent web:hover:border-accent">
                <View className="min-w-0 flex-1 gap-1">
                  <Text className="text-lg font-semibold text-ink sm:text-xl">{song.title}</Text>
                  <Text className="text-sm text-muted">{song.artist}</Text>
                </View>
                {song.key && <Text accessibilityLabel={messages.keyLabel(song.key)} className="rounded-md bg-accent-panel px-2.5 py-1.5 font-mono text-sm font-semibold text-accent">
                  {song.key}
                </Text>}
              </Pressable>
            </Link>
          </View>
        ))}
      </View>
    )}
    {(page > 1 || live?.nextPage) && <View role="navigation" aria-label={messages.resultPages} className="mt-4 flex-row flex-wrap items-center gap-4">
      {page > 1 && <Link href={pageHref(page - 1)} className={accountLinkClass}>{messages.previousPage}</Link>}
      <Text className="text-sm text-muted">{messages.pageNumber(formatInteger(page))}</Text>
      {live?.nextPage && <Link href={pageHref(live.nextPage)} className={accountLinkClass}>{messages.nextPage}</Link>}
    </View>}
  </>;
}

export default function CatalogPage() {
  const { messages } = useLocale();
  const params = useLocalSearchParams<{ page?: string }>();
  const parsedPage = Number(params.page ?? 1);
  const page = Number.isSafeInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  return (
    <PublicPage>
      <Head>
        <title>{`${messages.catalog} | DinaricChords`}</title>
        <meta name="description" content={messages.catalogDescription} />
        <link rel="canonical" href={publicUrl(catalogPath)} />
      </Head>

      <View className="mb-7 gap-2 sm:mb-9">
        <Text role="heading" aria-level={1} className="text-4xl font-bold leading-tight tracking-tight text-ink sm:text-6xl">
          {messages.songs}
        </Text>
        <Text className="text-base text-muted sm:text-lg">{messages.catalogIntro}</Text>
      </View>

      <CatalogList key={page} page={page} />
    </PublicPage>
  );
}
