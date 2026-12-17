import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text } from 'react-native';

import { getSong, listSongArrangements, type SongSummary } from '../../../../../packages/api-client/src/catalog';
import { SongNotFound } from '../../components/song-not-found';
import { useLocale } from '../../localization/locale-provider';
import { useAccountCopy } from '../account/account-copy';
import { AccountButton, AccountPage } from '../account/account-ui';
import type { PublicSong } from './catalog';
import { SongPage } from './song-page';

type State = { status: 'loading' | 'missing' | 'error' } | { status: 'arranged'; song: PublicSong } | { status: 'metadata'; song: SongSummary };
const guid = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;

function LiveSong({ id }: { id: string | undefined }) {
  const { messages } = useLocale();
  const copy = useAccountCopy();
  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!id || !guid.test(id)) {
      setState({ status: 'missing' });
      return;
    }
    const controller = new AbortController();
    const options = { signal: controller.signal, credentials: 'omit', cache: 'no-store' } as const;
    void Promise.all([getSong(id, options), listSongArrangements(id, options)]).then(([song, arrangements]) => {
      if (controller.signal.aborted) return;
      if (song.status === 404 || arrangements.status === 404) setState({ status: 'missing' });
      else if (song.status === 200 && arrangements.status === 200) {
        const first = arrangements.data[0];
        setState(first ? { status: 'arranged', song: { ...song.data, originalKey: first.originalKey, chordPro: first.chordPro } }
          : { status: 'metadata', song: song.data });
      } else setState({ status: 'error' });
    }).catch(() => {
      if (!controller.signal.aborted) setState({ status: 'error' });
    });
    return () => controller.abort();
  }, [id, attempt]);

  if (state.status === 'missing') return <SongNotFound />;
  if (state.status === 'arranged') return <SongPage song={state.song} live />;
  if (state.status === 'metadata') return (
    <AccountPage title={state.song.title}>
      <Text className="text-body text-ink">{state.song.artist}</Text>
      <Text className="text-body text-muted">{messages.chordsUnpublished}</Text>
    </AccountPage>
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
