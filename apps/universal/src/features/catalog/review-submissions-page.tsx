import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import type { SubmissionItem, SubmissionPage, SubmissionReceipt, SubmissionStatus } from '../../../../../packages/api-client/src/catalog';
import { useLocale } from '../../localization/locale-provider';
import { useAccountCopy } from '../account/account-copy';
import { AccountLinks } from '../account/account-pages';
import { administratorRole, useAccount } from '../account/account-provider';
import { AccountButton, AccountCheckbox, accountLinkClass, AccountPage } from '../account/account-ui';
import { AccountApiError, browserSession } from '../account/browser-session';
import { liveSongPath } from './catalog-paths';
import { ChordPreview } from './chord-sheet';
import { TimingSummary } from './timing-fields.web';
import { SongDraftsList } from './song-drafts-list';
import { SongGenres } from './song-genres';
import { useSubmissionCopy } from './submission-copy';

const statuses: SubmissionStatus[] = ['pending', 'published', 'rejected'];

function ReviewActions({ id, onReview }: { id: string; onReview: (receipt: SubmissionReceipt) => void }) {
  const copy = useAccountCopy();
  const [rights, setRights] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function review(decision: 'publish' | 'reject') {
    setBusy(true);
    setError('');
    try {
      onReview(await browserSession.reviewSong(id, { decision, rightsCleared: rights }));
    } catch (failure) {
      if (failure instanceof AccountApiError && failure.status === 409) setError(copy.conflict);
      else if (failure instanceof AccountApiError && (failure.status === 401 || failure.status === 403)) setError(copy.signInAgain);
      else setError(copy.unavailable);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View className="gap-2">
      <AccountCheckbox label={copy.clearRights} checked={rights} onChange={setRights} disabled={busy} />
      {error !== '' && <Text role="alert" className="text-body text-ink">{error}</Text>}
      <View className="flex-row flex-wrap gap-3">
        <AccountButton label={busy ? copy.working : copy.publish} onPress={() => void review('publish')} disabled={!rights || busy} primary />
        <AccountButton label={copy.reject} onPress={() => void review('reject')} disabled={busy} />
      </View>
    </View>
  );
}

function SubmissionCard({ item, review, onReview }: {
  item: SubmissionItem; review: boolean; onReview: (receipt: SubmissionReceipt) => void;
}) {
  const copy = useSubmissionCopy();
  const accountCopy = useAccountCopy();
  const { locale } = useLocale();
  const [open, setOpen] = useState(false);
  const [source, setSource] = useState(false);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' });

  return (
    <View className="gap-3 rounded-2xl border border-edge bg-panel p-4" role="listitem">
      <View className="flex-row flex-wrap items-start justify-between gap-2">
        <View className="min-w-0 flex-1 gap-1">
          <Text role="heading" aria-level={2} className="text-section-title font-bold text-ink web:break-words">{item.title}</Text>
          <Text className="text-body text-muted web:break-words">
            {[item.artist, item.originalKey, ...(review ? [item.isGuest ? accountCopy.guest : accountCopy.musician] : [])].join(' · ')}
          </Text>
          <SongGenres genres={item.genres} />
        </View>
        <Text className="rounded-md bg-accent-panel px-2.5 py-1 text-caption font-semibold text-accent">{copy[item.status]}</Text>
      </View>
      <Text className="text-caption text-muted">
        {copy.submittedAt} {date.format(new Date(item.submittedAt))}
        {item.reviewedAt ? ` · ${copy.reviewedAt} ${date.format(new Date(item.reviewedAt))}` : ''}
      </Text>
      <View className="flex-row flex-wrap items-center gap-3">
        <AccountButton label={open ? copy.hideArrangement : copy.showArrangement} expanded={open} onPress={() => setOpen(!open)} />
        {item.songId && <Link href={liveSongPath(item.songId)} className={accountLinkClass}>{copy.openSong}</Link>}
      </View>
      {open && <>
        <TimingSummary source={item.chordPro} />
        <AccountButton label={source ? copy.hideSource : copy.showSource} expanded={source} onPress={() => setSource(!source)} />
        <View className="max-h-96 rounded-lg bg-canvas p-3 web:overflow-auto" tabIndex={0} role="region"
          accessibilityLabel={source ? copy.source : copy.preview}>
          {source
            ? <Text selectable className="font-mono text-reading text-ink web:whitespace-pre-wrap web:break-words">{item.chordPro}</Text>
            : <ChordPreview source={item.chordPro} empty={copy.previewEmpty} />}
        </View>
        {review && item.status === 'pending' && <ReviewActions id={item.id} onReview={onReview} />}
      </>}
    </View>
  );
}

function SubmissionList({ status }: { status?: SubmissionStatus }) {
  const copy = useAccountCopy();
  const labels = useSubmissionCopy();
  const { messages } = useLocale();
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [queue, setQueue] = useState<SubmissionPage>();
  const [failure, setFailure] = useState<number>();
  const [receipt, setReceipt] = useState<SubmissionReceipt>();

  useEffect(() => {
    const controller = new AbortController();
    const request = status
      ? browserSession.reviewSubmissions(status, page, controller.signal)
      : browserSession.mySubmissions(page, controller.signal);
    void request.then((result) => {
      if (!controller.signal.aborted) setQueue(result);
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setFailure(error instanceof AccountApiError ? error.status : 500);
    });
    return () => controller.abort();
  }, [page, attempt, status]);

  function load(next: number) {
    setQueue(undefined);
    setFailure(undefined);
    setPage(next);
    setAttempt((current) => current + 1);
  }

  return <>
    {receipt && <View className="gap-1">
      <Text role="status" className="text-body text-ink">{receipt.songId ? copy.published : copy.rejected}</Text>
      {receipt.songId && <Link href={liveSongPath(receipt.songId)} className={accountLinkClass}>{labels.openSong}</Link>}
    </View>}
    {failure !== undefined ? <>
      <Text role="alert" className="text-body text-muted">
        {failure === 401 ? copy.signInAgain : failure === 403 && status ? copy.administratorOnly : copy.unavailable}
      </Text>
      {failure === 401 ? <AccountLinks /> : <AccountButton label={messages.retry} onPress={() => load(page)} />}
    </> : !queue ? <Text role="status" className="text-body text-muted">{copy.loading}</Text> : <>
      {queue.items.length === 0 && <Text role="status" className="text-body text-muted">
        {status === 'pending' ? copy.empty : status ? labels.historyEmpty : labels.myEmpty}
      </Text>}
      <View role="list" className="gap-4">
        {queue.items.map((item) => <SubmissionCard key={item.id} item={item} review={status !== undefined} onReview={(result) => {
          setReceipt(result);
          load(queue.items.length === 1 && page > 1 ? page - 1 : page);
        }} />)}
      </View>
      <View className="flex-row flex-wrap gap-3">
        {page > 1 && <AccountButton label={messages.previousPage} onPress={() => load(page - 1)} />}
        {queue.nextPage !== null && <AccountButton label={messages.nextPage} onPress={() => load(queue.nextPage!)} />}
      </View>
    </>}
  </>;
}

function SubmissionManagementPage({ review = false }: { review?: boolean }) {
  const copy = useAccountCopy();
  const labels = useSubmissionCopy();
  const { messages } = useLocale();
  const { account, reload } = useAccount();
  const [status, setStatus] = useState<SubmissionStatus>('pending');
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const router = useRouter();
  const drafts = !review && tab === 'drafts';
  const authorized = account.status === 'signed-in' && (!review || account.profile.roles.includes(administratorRole));

  return (
    <AccountPage title={review ? copy.review : labels.mySubmissions} wide>
      {!review && <Link href="/dodaj-pjesmu" className={accountLinkClass}>{labels.editor}</Link>}
      {account.status === 'loading' && <Text role="status" className="text-body text-muted">{copy.checking}</Text>}
      {account.status === 'error' && <>
        <Text role="alert" className="text-body text-muted">{copy.unavailable}</Text>
        <AccountButton label={messages.retry} onPress={reload} />
      </>}
      {account.status === 'guest' && <AccountLinks />}
      {account.status === 'signed-in' && !authorized && <Text role="alert" className="text-body text-muted">{copy.administratorOnly}</Text>}
      {authorized && <>
        {review ? <View role="group" accessibilityLabel={labels.filters} className="flex-row flex-wrap gap-2">
          {statuses.map((option) => (
            <AccountButton key={option} label={labels[option]} selected={option === status}
              primary={option === status} onPress={() => setStatus(option)} />
          ))}
        </View> : <View role="group" accessibilityLabel={labels.mySubmissions} className="flex-row flex-wrap gap-2">
          <AccountButton label={labels.submitted} selected={!drafts} primary={!drafts} onPress={() => router.setParams({ tab: 'submitted' })} />
          <AccountButton label={labels.drafts} selected={drafts} primary={drafts} onPress={() => router.setParams({ tab: 'drafts' })} />
        </View>}
        {drafts ? <SongDraftsList /> : <SubmissionList key={review ? status : 'mine'} status={review ? status : undefined} />}
      </>}
    </AccountPage>
  );
}

export default function ReviewSubmissionsPage() {
  return <SubmissionManagementPage review />;
}

export function MySubmissionsPage() {
  return <SubmissionManagementPage />;
}
