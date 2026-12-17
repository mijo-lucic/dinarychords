import { useEffect, useState } from 'react';
import { Text } from 'react-native';

import { getArtistBySlug, listArtistSongs, type ArtistSongPage, type ArtistSummary } from '../../../../../packages/api-client/src/catalog';
import { SongNotFound } from '../../components/song-not-found';
import { useLocale } from '../../localization/locale-provider';
import { useAccountCopy } from '../account/account-copy';
import { AccountButton, AccountPage } from '../account/account-ui';
import { hasDemoCatalog } from '../catalog/catalog';
import { artistsPath } from '../catalog/catalog-paths';
import { findPublicArtist } from './artist-catalog';
import { ArtistProfilePage } from './artist-profile-page';

type ProfileState = { status: 'loading' | 'missing' | 'error' }
  | { status: 'ready'; artist: ArtistSummary; songs: ArtistSongPage };

const validSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function LiveArtistProfile({ slug, live = false, waiting = false }: { slug?: string; live?: boolean; waiting?: boolean }) {
  const { messages } = useLocale();
  const copy = useAccountCopy();
  const [state, setState] = useState<ProfileState>({ status: 'loading' });
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const snapshot = slug ? findPublicArtist(slug) : undefined;

  useEffect(() => {
    if (!slug || !validSlug.test(slug)) return;

    const controller = new AbortController();
    const options = { signal: controller.signal, credentials: 'omit', cache: 'no-store' } as const;
    async function load(artistSlug: string) {
      try {
        const artist = await getArtistBySlug(artistSlug, options);
        if (controller.signal.aborted) return;
        if (artist.status !== 200) {
          setState({ status: artist.status === 404 ? 'missing' : 'error' });
          return;
        }
        const songs = await listArtistSongs(artist.data.id, { page }, options);
        if (controller.signal.aborted) return;
        setState(songs.status === 200
          ? { status: 'ready', artist: artist.data, songs: songs.data }
          : { status: songs.status === 404 ? 'missing' : 'error' });
      } catch {
        if (!controller.signal.aborted) setState({ status: 'error' });
      }
    }
    void load(slug);
    return () => controller.abort();
  }, [attempt, page, slug]);

  if (state.status === 'ready') {
    return <ArtistProfilePage artist={state.artist} songs={state.songs.items} live={live} page={page} nextPage={state.songs.nextPage}
      onPageChange={(next) => {
        setState({ status: 'loading' });
        setPage(next);
      }} />;
  }
  if ((!waiting && (!slug || !validSlug.test(slug))) || state.status === 'missing') {
    return <SongNotFound href={artistsPath} label={messages.artists} />;
  }
  if (snapshot && page === 1 && (state.status === 'loading' || hasDemoCatalog)) {
    return <ArtistProfilePage artist={snapshot} songs={snapshot.songs} live={live} />;
  }
  return (
    <AccountPage title={messages.artists}>
      <Text role="status" className="text-body text-muted">{state.status === 'loading' ? copy.loading : copy.catalogUnavailable}</Text>
      {state.status === 'error' && <AccountButton label={messages.retry} onPress={() => {
        setState({ status: 'loading' });
        setAttempt((value) => value + 1);
      }} />}
    </AccountPage>
  );
}
