import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text } from 'react-native';

import { getSong, getSongChords, listSongArrangements, type SongSummary } from '../../../../../packages/api-client/src/catalog';
import { PublicPage } from '../../components/public-page';
import { SongNotFound } from '../../components/song-not-found';
import { useLocale } from '../../localization/locale-provider';
import { useAccountCopy } from '../account/account-copy';
import { AccountButton, AccountPage } from '../account/account-ui';
import { listDemoSongs, type PublicSong } from './catalog';
import { SongPage } from './song-page';
import { SongGenres } from './song-genres';

type State = { status: 'loading' | 'missing' | 'error' } | { status: 'arranged'; song: PublicSong } | { status: 'metadata'; song: SongSummary };
const guid = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

async function loadSongById(id: string, options: RequestInit): Promise<State> {
  const [song, arrangements] = await Promise.all([getSong(id, options), listSongArrangements(id, options)]);
  if (song.status === 404 || arrangements.status === 404) return { status: 'missing' };
  if (song.status !== 200 || arrangements.status !== 200) return { status: 'error' };
  const first = arrangements.data[0];
  return first ? { status: 'arranged', song: { ...song.data, originalKey: first.originalKey, chordPro: first.chordPro } }
    : { status: 'metadata', song: song.data };
}

async function loadSongBySlug(artistSlug: string, songSlug: string, options: RequestInit): Promise<State> {
  const song = await getSongChords(artistSlug, songSlug, options);
  if (song.status === 200) return { status: 'arranged', song: song.data };
  return { status: song.status === 404 ? 'missing' : 'error' };
}

export function LiveSong({ id, artistSlug, songSlug }: { id?: string; artistSlug?: string; songSlug?: string }) {
  const { messages } = useLocale();
  const copy = useAccountCopy();
  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const demoSong = listDemoSongs().find((song) => song.artistSlug === artistSlug && song.songSlug === songSlug);

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal, credentials: 'omit', cache: 'no-store' } as const;
    const request = id && guid.test(id) ? loadSongById(id, options)
      : artistSlug && songSlug && slug.test(artistSlug) && slug.test(songSlug) ? loadSongBySlug(artistSlug, songSlug, options)
      : undefined;
    if (!request) {
      setState({ status: 'missing' });
      return;
    }
    void request.then((result) => {
      if (!controller.signal.aborted) setState(result);
    }).catch(() => {
      if (!controller.signal.aborted) setState({ status: 'error' });
    });
    return () => controller.abort();
  }, [artistSlug, attempt, id, songSlug]);

  if (state.status === 'missing') return <SongNotFound />;
  if (state.status === 'arranged') return <SongPage song={state.song} live={id !== undefined} />;
  if (state.status === 'metadata') return (
    <AccountPage title={state.song.title}>
      <Text className="text-body text-ink">{state.song.artist}</Text>
      <SongGenres genres={state.song.genres} />
      <Text className="text-body text-muted">{messages.chordsUnpublished}</Text>
    </AccountPage>
  );

  if (demoSong) return <SongPage song={demoSong} />;
  if (state.status === 'loading' && id === undefined) return (
    <PublicPage><Text role="status" className="text-body text-muted">{copy.loading}</Text></PublicPage>
  );

  return (
    <AccountPage title={messages.catalog}>
      <Text role="status" className="text-body text-muted">{state.status === 'loading' ? copy.loading : copy.catalogUnavailable}</Text>
      {state.status === 'error' && <AccountButton label={messages.retry} onPress={() => {
        setState({ status: 'loading' });
        setAttempt((current) => current + 1);
      }} />}
    </AccountPage>
  );
}

export default function LiveSongPage() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const songId = typeof id === 'string' ? id : undefined;
  return <LiveSong key={songId} id={songId} />;
}
