# ADR-014 Local Docker origin

**Status** Proposed

Local development uses one HTTPS origin at `https://localhost:8443`. NGINX serves the Expo export and proxies API and Identity requests to Kestrel. The two containers share a network namespace so the OpenID Connect backchannel can reach the same issuer URL as the browser. PostgreSQL and SMTP use Compose service names. The Mailpit inbox has its own loopback port.

Separate web and API origins would mirror the proposed staging topology and require local DNS, additional certificate names, and credentialed CORS for ordinary development. One origin makes local sign-in and the catalog available through a single address while preserving HTTPS cookies, the actual OIDC callback, and SMTP STARTTLS.

The launcher provisions a separate database volume, generates local certificates, and builds the Expo export from the running API. Verify a public deep link, catalog search, the same-origin callback, confirmation and recovery email, and a preference update through the proxy. [Local Docker setup](../../README.md#lokalni-docker-stack)
