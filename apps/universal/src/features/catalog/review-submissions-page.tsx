import { Link } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import type { PendingSubmission, SubmissionPage, SubmissionReceipt } from '../../../../../packages/api-client/src/catalog';
import { useLocale } from '../../localization/locale-provider';
import { useAccountCopy } from '../account/account-copy';
import { AccountLinks } from '../account/account-pages';
import { administratorRole, useAccount } from '../account/account-provider';
import { AccountButton, AccountCheckbox, accountLinkClass, AccountPage } from '../account/account-ui';
import { AccountApiError, browserSession } from '../account/browser-session';
import { liveSongPath } from './catalog-paths';

function ReviewCard({ item, onReview }: { item: PendingSubmission; onReview: (receipt: SubmissionReceipt) => void }) {
  const copy = useAccountCopy();
  const [rights, setRights] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function review(decision: 'publish' | 'reject') {
    setBusy(true);
    setError('');
    try {
      onReview(await browserSession.reviewSong(item.id, { decision, rightsCleared: rights }));
    } catch (failure) {
      if (failure instanceof AccountApiError && failure.status === 409) setError(copy.conflict);
      else if (failure instanceof AccountApiError && (failure.status === 401 || failure.status === 403)) setError(copy.signInAgain);
      else setError(copy.unavailable);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View className="gap-3 rounded-2xl border border-edge bg-panel p-5" role="listitem">
      <Text role="heading" aria-level={2} className="text-section-title font-bold text-ink">{item.title}</Text>
      <Text className="text-body text-muted">{[item.artist, item.originalKey, item.isGuest ? copy.guest : copy.musician].join(' · ')}</Text>
      <Text selectable className="rounded-lg bg-canvas p-3 font-mono text-reading text-ink">{item.chordPro}</Text>
      <AccountCheckbox label={copy.clearRights} checked={rights} onChange={setRights} disabled={busy} />
      {error !== '' && <Text role="alert" className="text-body text-ink">{error}</Text>}
      <View className="flex-row flex-wrap gap-3">
        <AccountButton label={busy ? copy.working : copy.publish} onPress={() => void review('publish')} disabled={!rights || busy} primary />
        <AccountButton label={copy.reject} onPress={() => void review('reject')} disabled={busy} />
      </View>
    </View>
  );
}

function Queue() {
  const copy = useAccountCopy();
  const { messages } = useLocale();
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [queue, setQueue] = useState<SubmissionPage>();
  const [failure, setFailure] = useState<number>();
  const [receipt, setReceipt] = useState<SubmissionReceipt>();

  useEffect(() => {
    const controller = new AbortController();
    void browserSession.pendingSubmissions(page, controller.signal).then((result) => {
      if (!controller.signal.aborted) setQueue(result);
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setFailure(error instanceof AccountApiError ? error.status : 500);
    });
    return () => controller.abort();
  }, [page, attempt]);

  function load(next: number) {
    setQueue(undefined);
    setFailure(undefined);
    setPage(next);
    setAttempt((current) => current + 1);
  }

  return <>
    {receipt && <View className="gap-1">
      <Text role="status" className="text-body text-ink">{receipt.songId ? copy.published : copy.rejected}</Text>
      {receipt.songId && <Link href={liveSongPath(receipt.songId)} className={accountLinkClass}>{messages.catalog}</Link>}
    </View>}
    {failure !== undefined ? <>
      <Text role="alert" className="text-body text-muted">{failure === 401 || failure === 403 ? copy.signInAgain : copy.unavailable}</Text>
      <AccountButton label={messages.retry} onPress={() => load(page)} />
    </> : !queue ? <Text role="status" className="text-body text-muted">{copy.loading}</Text> : <>
      {queue.items.length === 0 && <Text role="status" className="text-body text-muted">{copy.empty}</Text>}
      <View role="list" className="gap-4">
        {queue.items.map((item) => <ReviewCard key={item.id} item={item} onReview={(result) => {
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

export default function ReviewSubmissionsPage() {
  const copy = useAccountCopy();
  const { account } = useAccount();
  const authorized = account.status === 'signed-in' && account.profile.roles.includes(administratorRole);

  return (
    <AccountPage title={copy.review}>
      {account.status === 'loading' && <Text role="status" className="text-body text-muted">{copy.checking}</Text>}
      {account.status === 'error' && <Text role="alert" className="text-body text-muted">{copy.unavailable}</Text>}
      {account.status === 'guest' && <AccountLinks />}
      {account.status === 'signed-in' && !authorized && <Text role="alert" className="text-body text-muted">{copy.administratorOnly}</Text>}
      {authorized && <Queue />}
    </AccountPage>
  );
}
