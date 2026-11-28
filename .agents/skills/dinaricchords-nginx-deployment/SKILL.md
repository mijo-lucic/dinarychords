---
name: dinaricchords-nginx-deployment
description: Design or validate the proposed DinaricChords Cloudflare, NGINX, Certbot, and Docker Compose deployment. Use for web and API routing, TLS renewal, proxy trust, caching, and release verification.
---

# Prepare and verify deployment changes

1. Confirm the target environment, existing Compose services, and rendering mode. ADR-011 proposes NGINX Open Source, and the public web rendering choice is still pending ADR-007. Work from the existing config when present. For new config within scope, follow the planned `infrastructure/nginx/`, `infrastructure/certbot/`, and production Compose layout.
2. Route HTTPS from Cloudflare to NGINX on the Ubuntu VPS. The planned `dinaricchords.com` host serves the chosen Expo Web export or proxies to the internal SSR service. Route `api.dinaricchords.com` to Kestrel on the internal Docker network. Keep PostgreSQL on a private network with persistent storage and keep off-site backups recoverable.
3. Trust client IP and scheme information at NGINX only from the configured Cloudflare proxy sources. Pass controlled forwarded headers to Kestrel, where the internal NGINX proxy is the trusted source. Verify client IP in rate limiting and access logs and verify HTTPS scheme handling for redirects and auth callbacks where applicable.
4. Restrict Cloudflare and NGINX shared caches to explicitly public responses. Check that credentialed requests and private responses bypass shared caches. Ensure publication, revision updates, and takedowns refresh or invalidate the affected public representations on the layers that cache them.
5. Use Let's Encrypt certificates with Certbot in the proposed design. Validate origin certificate verification, issuance, renewal, and safe reload of NGINX after a successful renewal. Keep certificate material and DNS credentials outside tracked files. Use environment-specific domains and ACME settings from the deployment configuration.

For release verification, render the actual Compose configuration and run `nginx -t` in its deployment context before applying or reloading it. With authorized staging access, smoke-test HTTPS via Cloudflare on both hosts, direct public routes or the chosen SSR path, API health, and relevant cache and forwarded-header behavior. Rehearse the renewal and reload path when TLS changes. Identify the previous image and config for rollback and check schema compatibility before restoring an older application version. Report the checks performed and any unverified environment assumptions.
