import { Link } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import type { SongDraftPage } from '../../../../../packages/api-client/src/catalog';
import { useLocale } from '../../localization/locale-provider';
import { useAccountCopy } from '../account/account-copy';
import { AccountLinks } from '../account/account-pages';
import { AccountButton, accountLinkClass } from '../account/account-ui';
import { AccountApiError, browserSession } from '../account/browser-session';
import { songDraftPath } from './catalog-paths';
import { useSubmissionCopy } from './submission-copy';

export function SongDraftsList() {
  const { locale, messages } = useLocale();
  const copy = useAccountCopy();
  const labels = useSubmissionCopy();
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<SongDraftPage | number>();

  useEffect(() => {
    const controller = new AbortController();
    void browserSession.myDrafts(page, controller.signal).then((drafts) => {
      if (!controller.signal.aborted) setResult(drafts);
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setResult(error instanceof AccountApiError ? error.status : 500);
    });
    return () => controller.abort();
  }, [page, attempt]);

  function load(next: number) {
    setResult(undefined);
    setPage(next);
    setAttempt((value) => value + 1);
  }

  if (!result) return <Text role="status" className="text-body text-muted">{copy.loading}</Text>;
  if (typeof result === 'number') {
    const requiresSession = result === 401 || result === 403;
    return <>
      <Text role="alert" className="text-body text-muted">{requiresSession ? copy.signInAgain : copy.unavailable}</Text>
      {requiresSession ? <AccountLinks /> : <AccountButton label={messages.retry} onPress={() => load(page)} />}
    </>;
  }

  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' });
  const nextPage = result.nextPage;
  return <>
    {result.items.length === 0 && <Text role="status" className="text-body text-muted">{labels.draftEmpty}</Text>}
    <View role="list" className="gap-3">
      {result.items.map((item) => {
        const title = item.title || labels.untitledDraft;
        const metadata = [item.artist, item.originalKey].filter(Boolean).join(' · ');
        return (
          <View key={item.id} role="listitem" className="gap-2 rounded-2xl border border-edge bg-panel p-4">
            <Text role="heading" aria-level={2} className="text-section-title font-bold text-ink web:break-words">{title}</Text>
            {metadata !== '' && <Text className="text-body text-muted web:break-words">{metadata}</Text>}
            <Text className="text-caption text-muted">{date.format(new Date(item.updatedAt))}</Text>
            <Link href={songDraftPath(item.id)} className={accountLinkClass} accessibilityLabel={`${labels.resumeDraft} · ${title}`}>
              {labels.resumeDraft}
            </Link>
          </View>
        );
      })}
    </View>
    <View className="flex-row flex-wrap gap-3">
      {page > 1 && <AccountButton label={messages.previousPage} onPress={() => load(page - 1)} />}
      {nextPage != null && <AccountButton label={messages.nextPage} onPress={() => load(nextPage)} />}
    </View>
  </>;
}
