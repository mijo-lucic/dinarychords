import { randomUUID } from 'expo-crypto';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { SongDraftDetails, SongDraftUpdate } from '../../../../../packages/api-client/src/catalog';
import { AccountApiError, browserSession } from '../account/browser-session';

type DraftContent = Omit<SongDraftUpdate, 'version'>;
type SaveState =
  | { kind: 'idle' }
  | { kind: 'saving' }
  | { kind: 'failed'; error: unknown; unconfirmed?: SongDraftUpdate };

export const emptyDraftContent: DraftContent = { artist: '', title: '', originalKey: '', chordPro: '', genres: [] };
const saveDelayMs = 900;

function sameContent(current: DraftContent, saved: DraftContent) {
  const currentGenres = current.genres ?? [];
  const savedGenres = saved.genres ?? [];
  return current.artist === saved.artist && current.title === saved.title
    && current.originalKey === saved.originalKey && current.chordPro === saved.chordPro
    && currentGenres.length === savedGenres.length && currentGenres.every((genre, index) => genre === savedGenres[index]);
}

export function useDraftAutosave(content: DraftContent, initialDraft: SongDraftDetails | undefined,
  { enabled, paused }: { enabled: boolean; paused: boolean }) {
  const [acknowledged, setAcknowledged] = useState<{ draft?: SongDraftDetails; content: DraftContent }>(() => ({
    draft: initialDraft, content: initialDraft ?? emptyDraftContent,
  }));
  const [state, setState] = useState<SaveState>({ kind: 'idle' });
  const draftId = useRef(initialDraft?.id);
  const inFlight = useRef(false);
  const dirty = !sameContent(content, acknowledged.content);
  const conflict = state.kind === 'failed' && state.error instanceof AccountApiError
    && (state.error.status === 409 || state.error.status === 404);
  const canSave = enabled && !paused && !conflict
    && state.kind !== 'saving' && (dirty || state.kind === 'failed');

  const save = useCallback(async () => {
    if (!canSave || inFlight.current) return;
    inFlight.current = true;
    setState({ kind: 'saving' });
    // A lost response may have committed. Replay that payload before sending newer edits.
    const previous = state.kind === 'failed' ? state.unconfirmed : undefined;
    const input = previous ?? { ...content, version: acknowledged.draft?.version ?? 0 };
    try {
      draftId.current ??= randomUUID();
      const draft = await browserSession.saveDraft(draftId.current, input);
      setAcknowledged({ draft, content: input });
      setState({ kind: 'idle' });
    } catch (error) {
      const uncertain = !(error instanceof AccountApiError) || error.status >= 500;
      setState({ kind: 'failed', error, unconfirmed: previous ?? (uncertain ? input : undefined) });
    } finally {
      inFlight.current = false;
    }
  }, [acknowledged.draft, canSave, content, state]);

  useEffect(() => {
    if (!canSave || state.kind !== 'idle') return;
    const timer = setTimeout(() => void save(), saveDelayMs);
    return () => clearTimeout(timer);
  }, [canSave, save, state.kind]);

  function reset() {
    draftId.current = undefined;
    setAcknowledged({ content: emptyDraftContent });
    setState({ kind: 'idle' });
  }

  return { draft: acknowledged.draft, state, dirty, canSave, save, reset };
}
