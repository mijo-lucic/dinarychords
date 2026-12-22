import { Link } from 'expo-router';
import { useState, type PropsWithChildren } from 'react';
import { Platform, Text, View } from 'react-native';

import { useLocale } from '../../localization/locale-provider';
import { useSubmissionCopy } from '../catalog/submission-copy';
import { useAccountCopy } from './account-copy';
import { administratorRole, musicianRole, useAccount } from './account-provider';
import { AccountButton, accountLinkClass, AccountPage } from './account-ui';
import { AccountApiError, browserSession } from './browser-session';

function AccountPageLink({ href, children }: PropsWithChildren<{ href: string }>) {
  return Platform.OS === 'web'
    ? <Text {...{ href }} className={accountLinkClass}>{children}</Text>
    : <Link href={href} className={accountLinkClass}>{children}</Link>;
}

export function AccountLinks() {
  const { messages } = useLocale();
  const copy = useAccountCopy();
  return (
    <View className="flex-row flex-wrap gap-x-5">
      <AccountPageLink href={browserSession.loginUrl}>{copy.login}</AccountPageLink>
      <AccountPageLink href={browserSession.registerUrl}>{messages.createAccount}</AccountPageLink>
    </View>
  );
}

export function ProfilePage() {
  const { messages } = useLocale();
  const copy = useAccountCopy();
  const submissions = useSubmissionCopy();
  const { account, reload } = useAccount();
  const profile = account.status === 'signed-in' ? account.profile : null;
  const isAdministrator = profile?.roles.includes(administratorRole);

  return (
    <AccountPage title={copy.account}>
      {account.status === 'loading' && <Text role="status" className="text-body text-muted">{copy.checking}</Text>}
      {account.status === 'error' && <>
        <Text role="alert" className="text-body text-muted">{copy.unavailable}</Text>
        <AccountButton label={messages.retry} onPress={reload} />
      </>}
      {account.status === 'guest' && <AccountLinks />}
      {profile && <View className="gap-2 rounded-2xl border border-edge bg-panel p-5">
        {profile.displayName && <Text className="text-section-title font-semibold text-ink">{profile.displayName}</Text>}
        <Text className="text-body text-ink">{profile.email}</Text>
        <Text className="text-body text-muted">{profile.roles.map((role) => role === administratorRole ? copy.administrator : role === musicianRole ? copy.musician : role).join(' · ')}</Text>
        <AccountPageLink href={browserSession.manageUrl}>{copy.manage}</AccountPageLink>
        <Link href="/moje-prijave" className={accountLinkClass}>{submissions.mySubmissions}</Link>
        {isAdministrator && <Link href="/pregled-prijava" className={accountLinkClass}>{copy.review}</Link>}
        <Link href="/odjava" className={accountLinkClass}>{copy.logout}</Link>
      </View>}
    </AccountPage>
  );
}

export function LogoutPage() {
  const { account, reload, signOut } = useAccount();
  const { messages } = useLocale();
  const copy = useAccountCopy();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function logout() {
    setPending(true);
    setFailed(false);
    try {
      await signOut();
    } catch (error) {
      if (error instanceof AccountApiError && error.status === 401) reload();
      else setFailed(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <AccountPage title={copy.logout}>
      {account.status === 'loading' && <Text role="status" className="text-body text-muted">{copy.checking}</Text>}
      {account.status === 'guest' && <>
        <Text role="status" className="text-body text-muted">{copy.signedOut}</Text>
        <Link href="/pjesme" className={accountLinkClass}>{messages.browseCatalog}</Link>
      </>}
      {(failed || account.status === 'error') && <Text role="alert" className="text-body text-muted">{copy.unavailable}</Text>}
      {account.status === 'error' && <AccountButton label={messages.retry} onPress={reload} />}
      {account.status === 'signed-in' && <AccountButton label={pending ? copy.working : copy.logout} disabled={pending} onPress={logout} primary />}
    </AccountPage>
  );
}
