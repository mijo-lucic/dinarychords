# Staging release for search and identity

Build deployable images from the repository root. Use the same immutable API image for the standalone migration job and the running service. Publish the API first, then use its staging origin for the static Expo export.

```sh
docker build -f infrastructure/docker/Dockerfile.api -t "$STAGING_API_IMAGE" .
REQUIRE_CATALOG_API=1 CATALOG_API_URL="https://$STAGING_API_HOST" \
  EXPO_PUBLIC_WEB_ORIGIN="https://$STAGING_WEB_HOST" \
  EXPO_PUBLIC_IDENTITY_ORIGIN="https://$STAGING_API_HOST" pnpm build:web
docker build -f infrastructure/docker/Dockerfile.web -t "$STAGING_WEB_IMAGE" .
```

The web export requires the live catalog when `REQUIRE_CATALOG_API=1`. To bootstrap an empty staging host, build the export against an internal instance of the same API image with the staging catalog, then deploy both images. Verify the staged export uses the intended catalog and checked-in original or cleared content.

## Origin and database

Provide a protected Compose env file with image references, `STAGING_WEB_HOST`, `STAGING_API_HOST`, `STAGING_CERT_NAME`, `STAGING_LETSENCRYPT_DIRECTORY`, `STAGING_CLOUDFLARE_CONF`, and independent `STAGING_DB_MIGRATOR_PASSWORD` and `STAGING_DB_RUNTIME_PASSWORD` values. Use randomly generated hexadecimal database passwords for the connection-string interpolation. Set a distinct Compose project name and a nonoverlapping application subnet for the target.

Install the SAN certificate for both hostnames in the configured Certbot directory. Use Cloudflare Full (strict) for the origin. The real IP include contains only `set_real_ip_from` directives for the configured Cloudflare ranges. NGINX replaces forwarded headers and Kestrel trusts the configured NGINX address. The published ports and origin firewall should expose HTTPS to the configured Cloudflare proxies. Set the Cloudflare API hostname cache rule to bypass shared caches, including browser and bearer sessions.

On the web hostname, preserve `Cache-Control: no-store` for `/akordi/*`, `/api/v1/songs/*` and `/sitemap-akordi.xml`. After first deploying live chord pages, purge any previous CDN entries for `/akordi/*` and `sitemap.xml`. Verify a direct chord URL and the chord sitemap after publishing and withdrawing a cleared test revision without redeploying. The chord viewer and its per-song metadata render in the browser.

Run these commands with the staging project, env file, and target-specific Compose options. Preserve a database backup before the schema upgrade.

```sh
docker compose --env-file "$STAGING_ENV" -f infrastructure/docker-compose.staging.yml config --quiet
docker compose --env-file "$STAGING_ENV" -f infrastructure/docker-compose.staging.yml up -d --wait postgres
docker compose --env-file "$STAGING_ENV" -f infrastructure/docker-compose.staging.yml run --rm migrate
docker compose --env-file "$STAGING_ENV" -f infrastructure/docker-compose.staging.yml run --rm db-roles
docker compose --env-file "$STAGING_ENV" -f infrastructure/docker-compose.staging.yml up -d api
docker compose --env-file "$STAGING_ENV" -f infrastructure/docker-compose.staging.yml run --rm --no-deps nginx nginx -t
docker compose --env-file "$STAGING_ENV" -f infrastructure/docker-compose.staging.yml up -d nginx
```

The database is attached to a private network. After the migration, `db-roles` gives the API runtime role write access to the submissions table and the insert permissions used by publication. Search triggers update the live search projection in the publication transaction. The migration job owns schema changes and can run `--rebuild-search` to replace the search projection. Verify database recovery by restoring a `pg_dump` into a disposable database and checking migrations, published catalog reads, and search. Roll back by selecting the prior versioned images after checking their schema compatibility.

## Identity activation

Create an environment file at `STAGING_IDENTITY_ENV` and set these configuration names. The certificate files are mounted read-only from `STAGING_IDENTITY_FILES`. The key directory is mounted from `STAGING_KEY_DIRECTORY` and must be writable by the API image user.

| Settings | Staging values |
| --- | --- |
| `Identity__Enabled`, `Identity__Issuer`, `Identity__WebOrigin` | `true`, the exact HTTPS API origin, and the exact same-site HTTPS web origin |
| `Identity__WebClientSecret` | Random confidential-client secret at least 32 characters long |
| `Identity__NativeRedirectUri`, `Identity__NativeLogoutUri` | `dinaricchords://oauth/callback` and `dinaricchords://oauth/logout` for the Expo spike |
| `Identity__SigningCertificatePath`, `Identity__EncryptionCertificatePath`, `Identity__CertificatePassword` | Mounted PKCS#12 paths under `/run/identity` and their password from the staging secret store |
| `Identity__KeyDirectory` | `/var/identity-keys` |
| `Identity__Smtp__Host`, `Identity__Smtp__Port`, `Identity__Smtp__From`, `Identity__Smtp__User`, `Identity__Smtp__Password` | Staging email relay with STARTTLS and a verified sender |
| `Identity__RegistrationEnabled` | `true` after mailbox delivery and recovery are verified |

Provision the clients and roles with `docker compose … run --rm migrate --configure-identity` before recreating the API service with identity enabled. Accounts confirm their email and may enroll an authenticator in Account settings. To enroll a System Administrator, set `Identity__AdministratorEmail` in the operator's protected job environment and run `migrate --grant-administrator` after confirmation and authenticator enrollment. The operator then signs in with MFA to access `/pregled-prijava`. Existing accounts receive the Musician role on migration and pick up the claim at their next sign-in. Keep previous signing and encryption certificates mounted during token and key rotation using `Identity__PreviousSigningCertificatePath` and `Identity__PreviousEncryptionCertificatePath`. Keep copies of the certificates that protect existing data-protection keys until those keys are retired.

With SMTP configured, follow the **Forgot your password?** link from sign-in using a confirmed test account. Verify delivery from the configured sender, a reset link on the HTTPS API origin, sign-in with the new password, and rejection of the used link and old sessions. Reset links expire after 30 minutes and use the persistent Identity data-protection keys.

Through Cloudflare, verify TLS, `/health/ready`, public search, direct song HTML, the actual sitemap, a genuine missing-page 404, and cache bypass for account and submission requests. Exercise the web login callback, email confirmation, logout, and native sign-in and logout on an Expo development build. Submit original or cleared material as a guest, confirm its absence from public reads, then publish it from an MFA administrator session and verify catalog, search, and chord detail immediately. The main Expo configuration still targets web. Use the target's expected catalog size and agreed latency budget for the staging search check. Validate Certbot renewal and reload NGINX after a successful renewal. [Identity decision](../adr/013-first-party-identity.md) · [Catalog submissions](../adr/015-catalog-submissions.md)
