import {
  getGetBrowserCsrfUrl, getGetMeUrl, getLogoutSessionUrl, getUpdatePreferencesUrl,
  type AccountProfile, type CsrfToken, type PreferencesUpdate,
} from '../../../../../packages/api-client/src/catalog';

export function createBrowserSession(apiOrigin: string) {
  const origin = new URL(apiOrigin);

  async function request(path: string, init?: RequestInit) {
    const response = await fetch(new URL(path, origin), { ...init, credentials: 'include', cache: 'no-store' });
    if (!response.ok) throw new Error(`Account API returned HTTP ${response.status}.`);
    return response;
  }

  async function csrfHeaders() {
    const response = await request(getGetBrowserCsrfUrl());
    const { token }: CsrfToken = await response.json();
    return { 'X-CSRF-TOKEN': token };
  }

  return {
    loginUrl: new URL('/session/login', origin).href,
    async getMe(): Promise<AccountProfile> {
      return (await request(getGetMeUrl())).json();
    },
    async updatePreferences(preferences: PreferencesUpdate): Promise<AccountProfile> {
      const response = await request(getUpdatePreferencesUrl(), {
        method: 'PUT', headers: { ...await csrfHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify(preferences),
      });
      return response.json();
    },
    async logout() {
      await request(getLogoutSessionUrl(), { method: 'POST', headers: await csrfHeaders() });
    },
  };
}
