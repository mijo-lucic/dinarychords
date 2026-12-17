import { randomUUID } from 'expo-crypto';
import { Link } from 'expo-router';
import { useRef, useState } from 'react';
import { Text, TextInput, View } from 'react-native';

import type { NewSongSubmission, SubmissionReceipt } from '../../../../../packages/api-client/src/catalog';
import { useLocale } from '../../localization/locale-provider';
import { useAccountCopy } from '../account/account-copy';
import { AccountLinks } from '../account/account-pages';
import { musicianRole, useAccount } from '../account/account-provider';
import { AccountButton, AccountCheckbox, accountLinkClass, AccountPage } from '../account/account-ui';
import { AccountApiError, browserSession } from '../account/browser-session';
import { liveSongPath } from './catalog-paths';

const emptyForm = { artist: '', title: '', originalKey: '', chordPro: '', rightsAttested: false };
type SongInput = Omit<NewSongSubmission, 'id'>;

function SongField({ name, label, value, onChange, maxLength, help, multiline, disabled }: {
  name: string; label: string; value: string; onChange: (value: string) => void; maxLength: number;
  help?: string; multiline?: boolean; disabled: boolean;
}) {
  return (
    <View className="gap-2">
      <Text nativeID={`song-${name}-label`} className="text-label font-semibold text-ink">{label}</Text>
      {help && <Text nativeID={`song-${name}-help`} className="text-caption text-muted">{help}</Text>}
      <TextInput accessibilityLabel={label} aria-labelledby={`song-${name}-label`}
        aria-describedby={help ? `song-${name}-help` : undefined} aria-required
        value={value} onChangeText={onChange} maxLength={maxLength} multiline={multiline} editable={!disabled}
        textAlignVertical={multiline ? 'top' : 'center'} autoCorrect={false}
        className={`rounded-lg border border-edge bg-panel px-3 py-2.5 text-field text-ink web:focus-visible:outline web:focus-visible:outline-2 web:focus-visible:outline-accent ${multiline ? 'min-h-48 font-mono' : 'min-h-11'}`} />
    </View>
  );
}

export default function SubmitSongPage() {
  const { messages } = useLocale();
  const { account } = useAccount();
  const copy = useAccountCopy();
  const [form, setForm] = useState<SongInput>(emptyForm);
  const [optOut, setOptOut] = useState(false);
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [receipt, setReceipt] = useState<SubmissionReceipt>();
  const request = useRef<{ id: string; guest: boolean } | null>(null);
  const profile = account.status === 'signed-in' ? account.profile : null;
  const isMusician = profile?.roles.includes(musicianRole) === true;
  const guest = !isMusician || optOut;

  function update<K extends keyof SongInput>(field: K, value: SongInput[K]) {
    request.current = null;
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function submit() {
    if (![form.artist, form.title, form.originalKey, form.chordPro].every((value) => value.trim()) || !form.rightsAttested) {
      setErrors([copy.required]);
      return;
    }

    setPending(true);
    setErrors([]);
    try {
      if (!request.current || request.current.guest !== guest) request.current = { id: randomUUID(), guest };
      setReceipt(await browserSession.submitSong({ ...form, id: request.current.id }, guest));
    } catch (error) {
      if (error instanceof AccountApiError) {
        const validation = Object.values(error.problem?.errors ?? {}).flat();
        if (validation.length) setErrors(validation);
        else if (error.status === 401 || error.status === 403) setErrors([copy.signInAgain]);
        else if (error.status === 409) setErrors([copy.conflict]);
        else if (error.status === 429) setErrors([copy.waitToSubmit]);
        else setErrors([copy.unavailable]);
      } else setErrors([copy.unavailable]);
    } finally {
      setPending(false);
    }
  }

  function reset() {
    request.current = null;
    setForm(emptyForm);
    setReceipt(undefined);
  }

  return (
    <AccountPage title={copy.submit}>
      {receipt ? <>
        <Text role="status" className="text-body text-ink">{receipt.status === 'published' ? copy.published : receipt.status === 'rejected' ? copy.rejected : copy.queued}</Text>
        {receipt.songId && <Link href={liveSongPath(receipt.songId)} className={accountLinkClass}>{form.title}</Link>}
        <AccountButton label={copy.sendAnother} onPress={reset} />
      </> : <>
        <Text className="text-body text-muted">{copy.submitIntro}</Text>
        {account.status === 'guest' && <AccountLinks />}
        <Text role="status" className="text-body text-muted">
          {account.status === 'loading' ? copy.checking : guest ? copy.guestMode : `${copy.signedInAs} ${profile?.displayName || profile?.email}`}
        </Text>
        {isMusician && <AccountCheckbox label={copy.guest} checked={optOut} onChange={setOptOut} disabled={pending} />}
        <SongField name="artist" label={messages.artist} value={form.artist} onChange={(value) => update('artist', value)} maxLength={200} disabled={pending} />
        <SongField name="title" label={copy.title} value={form.title} onChange={(value) => update('title', value)} maxLength={250} disabled={pending} />
        <SongField name="key" label={messages.key} value={form.originalKey} onChange={(value) => update('originalKey', value)} maxLength={32} disabled={pending} />
        <SongField name="chords" label={copy.chordPro} help={copy.chordHelp} value={form.chordPro}
          onChange={(value) => update('chordPro', value)} maxLength={32_000} disabled={pending} multiline />
        <AccountCheckbox label={copy.rights} checked={form.rightsAttested} onChange={(value) => update('rightsAttested', value)} disabled={pending} />
        {errors.length > 0 && <Text role="alert" className="text-body text-ink">{errors.join('\n')}</Text>}
        <AccountButton label={pending ? copy.working : copy.submit} disabled={pending || account.status === 'loading'} onPress={submit} primary />
      </>}
    </AccountPage>
  );
}
