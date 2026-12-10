# ADR-013 First-party identity

**Status** Proposed

ASP.NET Core Identity owns accounts, verification, recovery, authenticator enrollment, and account preferences. OpenIddict issues authorization codes and tokens. The native public client uses authorization code with S256 PKCE, exact redirects, and Expo SecureStore. The confidential web client exchanges its code on the API host and keeps the web session in the host-only `__Host-dc-web` cookie.

The static web origin and API origin must use HTTPS and share a site, as `dinaricchords.com` and `api.dinaricchords.com` do. API CORS allows the configured web origin with credentials. Cookie-authenticated mutations require an antiforgery token. Native bearer requests select the bearer scheme explicitly. Current account and session state determines authorization. Elevated policies check current roles, and administrator access also requires MFA assurance from the login session.

Giving the static web app OAuth tokens would let it call the API directly and would require browser-side token storage, refresh, and revocation handling. Keeping web credentials at the API means staging must verify the issuer callback, cross-origin requests, and the cookie flow through NGINX. Native device smoke tests cover redirect handling, SecureStore, and the logout return path.

Self-registration assigns Musician and requires a configured email sender and email confirmation. An operator enrolls a System Administrator from a confirmed account with an authenticator. The database retains the existing `Administrator` role name. API bearer access tokens are signed JWTs with a 15-minute lifetime and are checked against live token, authorization, and account state. The browser uses its HttpOnly session and an antiforgery token for mutations. Staging uses persistent signing, encryption, and data-protection keys. Provisioning supports previous certificates during rotation. [Staging runbook](../architecture/staging-release.md) · [OpenIddict PKCE](https://documentation.openiddict.com/configuration/proof-key-for-code-exchange)
