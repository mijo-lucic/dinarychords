import { createContext, useContext, useEffect, useState, type PropsWithChildren } from 'react';

import type { AccountProfile } from '../../../../../packages/api-client/src/catalog';
import { browserSession } from './browser-session';

type AccountState = { status: 'loading' | 'guest' | 'error' } | { status: 'signed-in'; profile: AccountProfile };

const AccountContext = createContext<{
  account: AccountState;
  reload: () => void;
  signOut: () => Promise<void>;
} | null>(null);

export const musicianRole = 'Musician';
export const administratorRole = 'System Administrator';

export function AccountProvider({ children }: PropsWithChildren) {
  const [account, setAccount] = useState<AccountState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void browserSession.getMe(controller.signal).then((profile) => {
      if (!controller.signal.aborted) setAccount(profile ? { status: 'signed-in', profile } : { status: 'guest' });
    }).catch(() => {
      if (!controller.signal.aborted) setAccount({ status: 'error' });
    });
    return () => controller.abort();
  }, [attempt]);

  function reload() {
    setAccount({ status: 'loading' });
    setAttempt((value) => value + 1);
  }

  async function signOut() {
    await browserSession.logout();
    setAccount({ status: 'guest' });
  }

  return <AccountContext.Provider value={{ account, reload, signOut }}>{children}</AccountContext.Provider>;
}

export function useAccount() {
  const context = useContext(AccountContext);
  if (!context) throw new Error('useAccount requires AccountProvider.');
  return context;
}
