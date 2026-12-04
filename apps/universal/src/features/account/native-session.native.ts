import { AuthRequest, CodeChallengeMethod, ResponseType, exchangeCodeAsync, fetchDiscoveryAsync, refreshAsync } from 'expo-auth-session';
import * as SecureStore from 'expo-secure-store';
import { openAuthSessionAsync } from 'expo-web-browser';
import { getLogoutSessionUrl } from '../../../../../packages/api-client/src/catalog';

const clientId = 'dinaricchords-native';
const redirectUri = 'dinaricchords://oauth/callback';
const logoutUri = 'dinaricchords://oauth/logout';
const secureOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };

export function createNativeSession(issuer: string) {
  const origin = new URL(issuer);
  if (origin.protocol !== 'https:') throw new Error('Native authentication requires HTTPS.');

  const refreshKey = `dc.refresh.${origin.hostname}.${origin.port || '443'}`;
  const identityKey = `dc.identity.${origin.hostname}.${origin.port || '443'}`;
  let refreshInProgress: Promise<string | null> | undefined;

  async function discovery() {
    const document = await fetchDiscoveryAsync(origin.href);
    for (const endpoint of [document.authorizationEndpoint, document.tokenEndpoint, document.endSessionEndpoint]) {
      if (!endpoint || new URL(endpoint).origin !== origin.origin) throw new Error('Unexpected identity endpoint.');
    }
    return document;
  }

  async function refreshAccessToken() {
    const refreshToken = await SecureStore.getItemAsync(refreshKey, secureOptions);
    if (!refreshToken) return null;
    const tokens = await refreshAsync({ clientId, refreshToken }, await discovery());
    if (tokens.refreshToken) await SecureStore.setItemAsync(refreshKey, tokens.refreshToken, secureOptions);
    if (tokens.idToken) await SecureStore.setItemAsync(identityKey, tokens.idToken, secureOptions);
    return tokens.accessToken;
  }

  function restore() {
    refreshInProgress ??= refreshAccessToken().finally(() => { refreshInProgress = undefined; });
    return refreshInProgress;
  }

  return {
    async login() {
      const metadata = await discovery();
      const request = new AuthRequest({ clientId, redirectUri, responseType: ResponseType.Code,
        scopes: ['openid', 'offline_access'], usePKCE: true, codeChallengeMethod: CodeChallengeMethod.S256 });
      const result = await request.promptAsync(metadata);
      if (result.type !== 'success') return null;
      const verifier = request.codeVerifier;
      if (!verifier || !result.params.code) throw new Error('The identity response did not contain an authorization code.');

      const tokens = await exchangeCodeAsync({ clientId, redirectUri, code: result.params.code,
        extraParams: { code_verifier: verifier } }, metadata);
      if (!tokens.refreshToken || !tokens.idToken) throw new Error('The identity response did not contain a session.');
      await SecureStore.setItemAsync(refreshKey, tokens.refreshToken, secureOptions);
      await SecureStore.setItemAsync(identityKey, tokens.idToken, secureOptions);
      return tokens.accessToken;
    },
    restore,
    async logout(accessToken?: string) {
      try {
        const idToken = await SecureStore.getItemAsync(identityKey, secureOptions);
        if (idToken) {
          const url = new URL((await discovery()).endSessionEndpoint!);
          url.searchParams.set('id_token_hint', idToken);
          url.searchParams.set('post_logout_redirect_uri', logoutUri);
          if ((await openAuthSessionAsync(url.href, logoutUri)).type === 'success') return;
        }
        const bearer = accessToken || await restore();
        if (!bearer) return;
        const response = await fetch(new URL(getLogoutSessionUrl(), origin), {
          method: 'POST', headers: { Authorization: `Bearer ${bearer}` },
        });
        if (!response.ok) throw new Error(`Account logout returned HTTP ${response.status}.`);
      } finally {
        await SecureStore.deleteItemAsync(refreshKey, secureOptions);
        await SecureStore.deleteItemAsync(identityKey, secureOptions);
      }
    },
  };
}
