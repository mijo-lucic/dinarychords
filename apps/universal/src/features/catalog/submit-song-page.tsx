import { scanSheet } from '@dinaric-chords/chords';
import { readTiming } from '@dinaric-chords/chords/performance';
import { randomUUID } from 'expo-crypto';
import { Link, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Text, TextInput, View } from 'react-native';

import type { NewSongSubmission, SongDraftDetails, SubmissionReceipt } from '../../../../../packages/api-client/src/catalog';
import { useLocale } from '../../localization/locale-provider';
import { useAccountCopy } from '../account/account-copy';
import { AccountLinks } from '../account/account-pages';
import { musicianRole, useAccount } from '../account/account-provider';
import { AccountButton, AccountCheckbox, accountLinkClass, AccountPage } from '../account/account-ui';
import { AccountApiError, browserSession } from '../account/browser-session';
import { liveSongPath } from './catalog-paths';
import { ChordEditor } from './chord-editor.web';
import { useSubmissionCopy } from './submission-copy';
import { usePerformanceCopy } from './performance-copy';
import { emptyDraftContent, useDraftAutosave } from './use-draft-autosave';

const emptyForm = { ...emptyDraftContent, rightsAttested: false };
type SongInput = Omit<NewSongSubmission, 'id'>;
const myDraftsPath = { pathname: '/moje-prijave', params: { tab: 'drafts' } } as const;
const draftIdPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const maxGenres = 10;
const maxGenreLength = 50;
const controlCharacter = /[\u0000-\u001f\u007f-\u009f]/;

function SongField({ name, label, value, onChange, maxLength, disabled, hint, error }: {
  name: string; label: string; value: string; onChange: (value: string) => void; maxLength?: number;
  disabled: boolean; hint?: string; error?: string;
}) {
  return (
    <View className="min-w-0 flex-1 gap-2">
      <Text nativeID={`song-${name}-label`} className="text-label font-semibold text-ink">{label}</Text>
      <TextInput accessibilityLabel={label} aria-labelledby={`song-${name}-label`} aria-required={!hint}
        aria-describedby={error ? `song-${name}-hint song-${name}-error` : hint ? `song-${name}-hint` : undefined}
        aria-invalid={Boolean(error)}
        value={value} onChangeText={onChange} maxLength={maxLength} editable={!disabled} autoCorrect={false}
        className="min-h-11 rounded-lg border border-edge bg-panel px-3 py-2.5 text-field text-ink web:focus-visible:outline web:focus-visible:outline-2 web:focus-visible:outline-accent" />
      {hint && <Text nativeID={`song-${name}-hint`} className="text-caption text-muted">{hint}</Text>}
      {error && <Text nativeID={`song-${name}-error`} role="alert" className="text-caption text-ink">{error}</Text>}
    </View>
  );
}

function SongEditor({ initialDraft }: { initialDraft?: SongDraftDetails }) {
  const { messages } = useLocale();
  const { account } = useAccount();
  const copy = useAccountCopy();
  const editor = useSubmissionCopy();
  const { t } = usePerformanceCopy();
  const [form, setForm] = useState<SongInput>(() => initialDraft ? {
    artist: initialDraft.artist, title: initialDraft.title, originalKey: initialDraft.originalKey,
    chordPro: initialDraft.chordPro, rightsAttested: false,
  } : emptyForm);
  const [genresText, setGenresText] = useState(() => initialDraft?.genres?.join(', ') ?? '');
  const [optOut, setOptOut] = useState(false);
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [receipt, setReceipt] = useState<SubmissionReceipt>();
  const request = useRef<{ id: string; guest: boolean } | null>(null);
  const profile = account.status === 'signed-in' ? account.profile : null;
  const isMusician = profile?.roles.includes(musicianRole) === true;
  const autosaveEnabled = isMusician && !optOut;
  const { artist, title, originalKey, chordPro } = form;
  const genres = useMemo(() => genresText.split(',').map((name) => name.trim()).filter(Boolean), [genresText]);
  const invalidGenres = genres.length > maxGenres
    || genres.some((genre) => genre.length > maxGenreLength || controlCharacter.test(genre));
  const content = useMemo(() => ({ artist, title, originalKey, chordPro, genres }), [artist, title, originalKey, chordPro, genres]);
  const autosave = useDraftAutosave(content, initialDraft, {
    enabled: autosaveEnabled, paused: pending || receipt !== undefined || invalidGenres,
  });
  const saved = autosave.draft;
  const guest = !saved && (!isMusician || optOut);
  const readOnly = saved !== undefined && !isMusician;
  const disabled = pending || readOnly || account.status === 'loading';
  const awaitingSave = autosaveEnabled && (autosave.dirty || autosave.state.kind !== 'idle');

  function update<K extends keyof SongInput>(field: K, value: SongInput[K]) {
    request.current = null;
    setForm((current) => ({ ...current, [field]: value }));
  }

  function errorMessages(error: unknown, draftAction: boolean): string[] {
    if (error instanceof AccountApiError) {
      if (error.problem?.type === 'urn:dinaricchords:local-api-unavailable') return [editor.localApiUnavailable];
      const validation = Object.values(error.problem?.errors ?? {}).flat();
      if (validation.length) return validation;
      if (error.status === 401 || error.status === 403) return [copy.signInAgain];
      if (error.status === 404 && draftAction) return [editor.draftUnavailable];
      if (error.status === 409) return [draftAction && error.problem?.type === 'urn:dinaricchords:draft-changed' ? editor.draftConflict : copy.conflict];
      if (error.status === 429) return [copy.waitToSubmit];
    }
    return [copy.unavailable];
  }

  async function submit() {
    if (awaitingSave || invalidGenres) return;
    const timingErrors = readTiming(scanSheet(form.chordPro)).errors;
    if (timingErrors.length) {
      setErrors([t('invalid') + ' ' + timingErrors.join(', ')]);
      return;
    }
    if (![form.artist, form.title, form.originalKey, form.chordPro].every((value) => value.trim()) || !form.rightsAttested) {
      setErrors([copy.required]);
      return;
    }

    setPending(true);
    setErrors([]);
    try {
      if (saved) {
        setReceipt(await browserSession.submitDraft(saved.id, {
          draft: { ...content, version: saved.version }, rightsAttested: form.rightsAttested,
        }));
      } else {
        if (!request.current || request.current.guest !== guest) request.current = { id: randomUUID(), guest };
        setReceipt(await browserSession.submitSong({ ...content, rightsAttested: form.rightsAttested, id: request.current.id }, guest));
      }
    } catch (error) {
      setErrors(errorMessages(error, saved !== undefined));
    } finally {
      setPending(false);
    }
  }

  function reset() {
    request.current = null;
    autosave.reset();
    setForm(emptyForm);
    setGenresText('');
    setReceipt(undefined);
  }

  const saveFailed = autosave.state.kind === 'failed';
  const saveStatus = autosave.state.kind === 'failed' ? editor.draftSaveFailed
    : autosave.state.kind === 'saving' ? editor.draftSaving
      : autosave.dirty ? editor.draftDirty
        : saved ? editor.draftSaved : editor.draftAutosave;

  return (
    <AccountPage title={editor.editor} wide>
      {receipt ? <>
        <Text role="status" className="text-body text-ink">{receipt.status === 'published' ? copy.published : receipt.status === 'rejected' ? copy.rejected : copy.queued}</Text>
        {receipt.songId && <Link href={liveSongPath(receipt.songId)} className={accountLinkClass}>{form.title}</Link>}
        {!guest && <Link href="/moje-prijave" className={accountLinkClass}>{editor.mySubmissions}</Link>}
        {initialDraft
          ? <Link href="/dodaj-pjesmu" replace className={accountLinkClass}>{copy.sendAnother}</Link>
          : <AccountButton label={copy.sendAnother} onPress={reset} />}
      </> : <>
        <Text className="text-body text-muted">{copy.submitIntro}</Text>
        {isMusician && !saved && <AccountCheckbox label={copy.guest} checked={optOut} onChange={(value) => {
          request.current = null;
          setOptOut(value);
        }} disabled={pending || autosave.state.kind === 'saving'
          || (autosave.state.kind === 'failed' && autosave.state.unconfirmed !== undefined)} />}
        <View className="gap-3 rounded-2xl border border-edge bg-panel p-4">
          <Text role="heading" aria-level={2} className="text-section-title font-semibold text-ink">{editor.details}</Text>
          <View className="gap-3 md:flex-row">
            <SongField name="title" label={copy.title} value={form.title} onChange={(value) => update('title', value)} maxLength={250} disabled={disabled} />
            <SongField name="artist" label={messages.artist} value={form.artist} onChange={(value) => update('artist', value)} maxLength={200} disabled={disabled} />
            <SongField name="key" label={messages.key} value={form.originalKey} onChange={(value) => update('originalKey', value)} maxLength={32} disabled={disabled} />
          </View>
          <SongField name="genres" label={messages.genres} value={genresText} disabled={disabled}
            hint={editor.genresHint} error={invalidGenres ? editor.genresInvalid : undefined} onChange={(value) => {
              request.current = null;
              setGenresText(value);
            }} />
        </View>
        {autosaveEnabled && <View className="flex-row flex-wrap items-center justify-between gap-2 rounded-xl border border-edge bg-panel px-4 py-2">
          <View className="min-w-0 flex-1 gap-1">
            <Text role="status" className="text-body font-semibold text-ink">{saveStatus}</Text>
            {autosave.state.kind === 'failed' && <Text className="text-caption text-muted">
              {errorMessages(autosave.state.error, true).join('\n')}
            </Text>}
          </View>
          <AccountButton label={saveFailed ? messages.retry : editor.saveDraft}
            disabled={!autosave.canSave} onPress={() => void autosave.save()} />
        </View>}
        <ChordEditor value={form.chordPro} onChange={(value) => update('chordPro', value)} disabled={disabled} />
        <View className="gap-2 rounded-2xl border border-edge bg-panel p-4">
          <Text role="status" className="text-body text-muted">
            {account.status === 'loading' ? copy.checking : guest ? copy.guestMode : `${copy.signedInAs} ${profile?.displayName || profile?.email}`}
          </Text>
          {account.status === 'guest' && <AccountLinks />}
          {readOnly && <Text role="status" className="text-body text-muted">{editor.draftRestricted}</Text>}
          <AccountCheckbox label={copy.rights} checked={form.rightsAttested} onChange={(value) => update('rightsAttested', value)} disabled={disabled} />
          {errors.length > 0 && <Text role="alert" className="text-body text-ink">{errors.join('\n')}</Text>}
          <AccountButton label={pending ? copy.working : autosaveEnabled ? editor.submitDraft : copy.submit}
            disabled={disabled || awaitingSave || invalidGenres} onPress={submit} primary />
          {saved && <Link href={myDraftsPath} className={accountLinkClass}>{editor.mySubmissions}</Link>}
        </View>
      </>}
    </AccountPage>
  );
}

function DraftEditor({ id }: { id: string }) {
  const { messages } = useLocale();
  const { account, reload } = useAccount();
  const copy = useAccountCopy();
  const labels = useSubmissionCopy();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<SongDraftDetails | number>();
  const owner = account.status === 'signed-in' ? account.profile.id : undefined;
  const validId = draftIdPattern.test(id);

  useEffect(() => {
    if (!owner || !validId) return;
    const controller = new AbortController();
    void browserSession.getDraft(id, controller.signal).then((draft) => {
      if (!controller.signal.aborted) setResult(draft);
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setResult(error instanceof AccountApiError ? error.status : 500);
    });
    return () => controller.abort();
  }, [id, owner, validId, attempt]);

  if (owner && result && typeof result === 'object') return <SongEditor initialDraft={result} />;

  return (
    <AccountPage title={labels.editor} wide>
      <Link href={myDraftsPath} className={accountLinkClass}>{labels.mySubmissions}</Link>
      {!validId || result === 404
        ? <Text role="alert" className="text-body text-muted">{labels.draftUnavailable}</Text>
        : account.status === 'guest' || result === 401 || result === 403
          ? <><Text className="text-body text-muted">{copy.signInAgain}</Text><AccountLinks /></>
          : account.status === 'error' || typeof result === 'number'
            ? <>
              <Text role="alert" className="text-body text-muted">{copy.unavailable}</Text>
              <AccountButton label={messages.retry} onPress={() => {
                setResult(undefined);
                if (account.status === 'error') reload();
                else setAttempt((value) => value + 1);
              }} />
            </>
            : <Text role="status" className="text-body text-muted">{copy.loading}</Text>}
    </AccountPage>
  );
}

export default function SubmitSongPage() {
  const { draft } = useLocalSearchParams<{ draft?: string }>();
  const { account } = useAccount();
  const accountKey = account.status === 'signed-in' ? account.profile.id : 'guest';
  return draft === undefined ? <SongEditor key={accountKey} /> : <DraftEditor key={`${accountKey}:${draft}`} id={draft} />;
}
