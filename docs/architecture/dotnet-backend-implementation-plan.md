# DinaricChords .NET backend implementation plan

Upgrade the existing ASP.NET Core 10 backend in place. Preserve the public catalog API and PostgreSQL data while making Catalog and Arrangements ownership explicit. Then add catalog search, identity, and a complete contribution-to-publication workflow. The target is one deployable API, one PostgreSQL database with module-owned schemas, and REST contracts shared by web, iOS, and Android.

This proposal applies the v0.3 architecture’s backend, database, API, release, and security roadmap (§§7–12, 15–18, 20, and 22). The first release increment covers the read-only catalog foundation and staging. Identity and moderated contributions follow in separate increments. Confirm which personalization features belong in the MVP before implementing Collections. [Architecture Overview Plan v0.3](../../../Architecture%20Overview%20Plan.md)

## Current backend

| Area | Current state and impact |
| --- | --- |
| Runtime and layout | `backend/DinaricChords.slnx` targets `net10.0`. The API hosts minimal endpoints, Catalog and Arrangements have separate domain and query contracts, and Infrastructure implements both through a shared `DinaricChordsDbContext`. [Solution](../../backend/DinaricChords.slnx) · [ADR-005](../adr/005-modular-monolith.md) |
| Data | The initial migration creates the `catalog` and `arrangements` schemas, preserves a foreign key between arrangements and songs, and uses a partial unique index to allow one published revision per arrangement. A Development-only seed loads original demo material. [Initial migration](../../backend/src/DinaricChords.Infrastructure/Persistence/Migrations/20261128231916_InitialCatalog.cs) · [API startup](../../backend/src/DinaricChords.Api/Program.cs) |
| HTTP | The `/api/v1` GET endpoints expose songs, artists, and arrangements. The host also exposes `/health` for database connectivity, liveness and readiness probes, and Development OpenAPI at `/openapi/v1.json`. The README documents `ConnectionStrings__DinaricChordsDb` and local User Secrets. [Catalog endpoints](../../backend/src/DinaricChords.Api/Features/Catalog/CatalogEndpoints.cs) · [Arrangement endpoints](../../backend/src/DinaricChords.Api/Features/Arrangements/ArrangementEndpoints.cs) · [API startup](../../backend/src/DinaricChords.Api/Program.cs) · [README](../../README.md) |
| Publication | Song reads check `Song.IsPublished`. Arrangement reads additionally require a published, cleared revision. The static web export reads song pages, fetches each song’s arrangements, uses the first one, and skips songs without a public arrangement. Updating deployed pages and sitemap requires publishing another export. [Song queries](../../backend/src/DinaricChords.Infrastructure/Persistence/CatalogQueries.cs) · [Arrangement queries](../../backend/src/DinaricChords.Infrastructure/Persistence/ArrangementQueries.cs) · [Export consumer](../../apps/universal/scripts/catalog-snapshot.mjs) |
| Delivery | Local Compose provisions PostgreSQL 18 with a loopback binding. The integration suite uses disposable PostgreSQL containers. The GitHub Actions workflow verifies the backend and runs a live API-backed web export. [Local Compose](../../infrastructure/docker-compose.yml) · [CI workflow](../../.github/workflows/backend.yml) |

## Module boundaries

Use `Api` for composition, HTTP transport, authentication middleware, and OpenAPI. Keep each feature’s use cases and application contracts with its module under `backend/src/Modules/`. Domain code owns invariants. Infrastructure owns adapter implementations, database mappings, and migrations. Keep calls between modules on explicit application contracts. Enforce those dependencies with architecture tests as the modules are added.

| Module | Owns |
| --- | --- |
| Catalog | Artists, aliases, songs, albums, genres, slugs, and catalog metadata. Changes to canonical slugs require a redirect or an explicit URL migration. |
| Arrangements | Arrangements, immutable ChordPro revision payloads, revision validation, the published revision, and the public arrangement contract. |
| Search | Normalized discovery documents, indexes, ranking, and paged public results. Catalog and Arrangements remain the sources for their data. |
| Identity | Account lifecycle, profiles and preferences, roles, and OIDC registration and policies. |
| Collections | User-owned favorites and private songbooks when approved for the MVP. |
| Contributions | Contributor-owned drafts, submission, editing permissions, and the exact revision sent for review. |
| Moderation | Review decisions, reports, and moderation audit history. Sends approval or revocation through the application contracts that own the affected state. |
| Administration | Privileged workflows for catalog maintenance, rights records, restrictions, and takedowns. Calls the owning module for changes to its state. |

Keep one migration stream and the shared EF Core context for the first upgrade. Organize mappings and adapters by module, retain existing database constraints, and keep cross-schema read joins inside Infrastructure. Expose those reads through application contracts. Route each write through its owning module. This preserves the existing migration history and simplifies atomic publication operations. Per-module contexts would enforce stronger persistence boundaries and require coordination of migration history and transactions. Revisit that option when database permission or ownership requirements warrant it. Add each project when its first slice needs it.

## Delivery sequence

| Phase | Deliverable | Dependency |
| --- | --- | --- |
| 1 | Repeatable .NET build, migrations, and tests for the existing public API | Current workspace |
| 2 | Modular read API, reproducible OpenAPI and Orval client, catalog expansion | Phase 1 |
| 3 | Regional PostgreSQL search and a read-only staging release | Phase 2. Deployment work can start in Phase 1. |
| 4 | Identity and authorized account endpoints | Phase 2. Can proceed alongside search. |
| 5 | ChordPro validation, contributions, moderation, rights, and publication | Phases 2 and 4. Integrate with Search when enabled. |
| 6 | Production rollout with publication, takedown, and recovery verified | Phases 3–5 and the applicable release decisions |

### 1. Make the current slice repeatable

1. Bring the current backend source and migration into the implementation baseline. Correct the README to use `ConnectionStrings__DinaricChordsDb` and keep demo seeding Development-only. Exclude local IDE artifacts from the source baseline.
2. Pin a supported .NET 10 SDK feature band for the repo and CI, with an intentional patch roll-forward policy. Pin `dotnet-ef` locally and align EF Core, Npgsql, and the API container runtime on a tested combination. Run a clean restore and build in CI. [Microsoft .NET support policy](https://dotnet.microsoft.com/en-us/platform/support/policy/dotnet-core)
3. Add xUnit tests and an ASP.NET Core test host backed by PostgreSQL Testcontainers. Exercise the checked-in migration on an empty database, seed twice, and verify schema, row counts, and the unique published-revision constraint. Add fixtures for an unpublished song, a published song with no public arrangement, and draft or uncleared revisions.
4. Freeze the existing HTTP behavior before moving endpoints. Cover operation names, camel-case JSON, song ordering by artist slug and song slug, page defaults and bounds, `nextPage`, not-found and validation behavior, and arrangement ordering by `DisplayOrder` then ID. Include the case where the existing published-song endpoint returns an empty arrangement list. Run the API-backed Expo export to verify the first-arrangement selection, deep links, and sitemap.
5. Keep `/health` available for existing callers. Add liveness and PostgreSQL-backed readiness for deployment probes. Apply schema changes as an explicit release step and exercise both fresh install and upgrade from the initial migration using populated fixtures.

**Exit criterion.** A clean CI checkout restores, builds, migrates, and passes the same `/api/v1` contract tests and API-backed Expo export on the pinned toolchain.

### 2. Establish module boundaries and API contracts

1. Move the four existing endpoints into Catalog and Arrangements feature groups. Keep the nested route `/api/v1/songs/{id}/arrangements`, its response semantics, and the existing names `ListSongs`, `GetSong`, `ListSongArrangements`, and `GetArrangement`. Keep database types out of the HTTP and domain contracts. Use reviewed `ProblemDetails` and validation responses for new endpoints and record any deliberate changes to existing status or response shapes.
2. Partition EF mappings inside Infrastructure by table owner. Preserve existing schema and migration identity in this refactor. Add architecture checks for domain independence, permitted module references, and HTTP/EF dependencies at the right boundary.
3. Export OpenAPI in CI with stable operation IDs and documented response schemas, status codes, pagination, and security policies as those are introduced. Generate the Orval client into `packages/api-client` from that artifact, verify generation is reproducible, and typecheck the consumers. Exercise the existing Node export against the live API in CI so schema checks also cover its runtime assumptions. Switch consumers incrementally when the generated client supports their runtime.
4. Add artist detail and song-list reads under `/api/v1/artists` and the catalog metadata needed for launch. Add aliases before Search indexes them. Keep the primary artist and canonical slug stable when introducing multi-artist credits, and backfill the link table before changing reads. Introduce album and genre relationships when a catalog or editorial slice needs them. Use explicit endpoint ordering and bounded pagination for new collections.
5. Apply the agreed eligibility rule. Published, cleared song metadata can appear in catalog and search before a public arrangement exists. Chord content and static chord pages require a public, cleared revision. Verify each enabled surface against the applicable audience rules. [ADR-012](../adr/012-public-catalog-eligibility.md)

**Exit criterion.** Existing API and web export checks stay green, fresh schema changes pass the upgrade test, and a clean checkout regenerates the client from the documented contract.

### 3. Add regional search and stage the read API

1. Add `GET /api/v1/search?q=…` for public song and artist discovery. Specify bounded query length and page size, result kinds, empty-query behavior, and deterministic relevance ordering with a stable ID tie break. Preserve original spelling and diacritics in responses.
2. Use one normalization path for indexed text and queries. Define fixtures for `Đ`/`Dj`, Cyrillic transliteration, accent folding, aliases, punctuation such as `D-moll`/`D mol`, and typo matches. Start with normalized PostgreSQL FTS for token matching and `pg_trgm` for fuzzy matches. Weight title and artist matches and defer popularity ranking until there are meaningful signals. Provision extensions and the matching indexes through migrations. [PostgreSQL 18 full-text search](https://www.postgresql.org/docs/18/textsearch.html) · [PostgreSQL 18 pg_trgm](https://www.postgresql.org/docs/18/pgtrgm.html)
3. Store Search’s projection in PostgreSQL. Build a repeatable backfill and update it from catalog and publication changes. Filter using authoritative publication and audience state in the query before ranking, result counts, or pagination. Check source revision or version for indexed content that may have been replaced. Test a stale projection after unpublish or takedown so it cannot return stale content.
4. Test ranking with representative regional queries and inspect PostgreSQL query plans against representative catalog volume. Agree staging latency and load targets before exposure. Verify that API errors cannot cause the production web build to fall back to demo data.
5. Package the API and a separately run migration artifact. Stage the read API behind Cloudflare → NGINX → Kestrel using the proposed topology. Keep the database and Kestrel private, use runtime credentials without DDL privileges, and protect staging with its own secrets. Run Compose configuration validation, `nginx -t`, migration and restore checks, and HTTPS smoke tests before marking the read-only increment ready. [Deployment proposal](../../../Nginx%20architecture.md)

**Exit criterion.** Regional relevance fixtures pass on PostgreSQL, restricted and stale entries stay out of results and counts, and staging serves the deployed API and current public export.

### 4. Add identity and user-owned resources

1. Add ASP.NET Core Identity and OpenIddict in the Identity module. Run a client integration spike for authorization code with PKCE on mobile and OIDC-backed secure HttpOnly cookies on web. Validate redirect URIs, SecureStore use on mobile, signing key persistence and rotation, and CSRF protection for cookie-authenticated mutations. Document the consequence of the `dinaricchords.com` and `api.dinaricchords.com` origin split for CORS, credentials, and session handling before choosing the web integration. [OpenIddict PKCE](https://documentation.openiddict.com/configuration/proof-key-for-code-exchange)
2. Add role and resource policies for registered users, contributors, moderators, and administrators. Implement account endpoints such as `/api/v1/users/me` and preferences. Cover account verification and recovery, logout and revocation semantics, rate limiting, and administrator MFA before opening registration.
3. The confirmed Phase 4 scope covers identity and account preferences. Collections belongs to a later increment. [ADR-013](../adr/013-first-party-identity.md)

**Exit criterion.** Web and mobile sign-in and logout succeed through the staged proxy. Endpoint tests cover anonymous, authorized, and wrong-owner requests, plus cookie CSRF protection and administrator MFA.

### 5. Deliver one contribution-to-publication workflow

1. Use C# server validation for a documented ChordPro subset, with shared examples for the TypeScript parser and the backend validator. Specify tolerated directives, malformed chord and section errors, required fields, content limits, duplicate rules, and the input notation when `B` is ambiguous. Preserve original ChordPro and keep transposition on the client. Apply validation before storing an accepted revision and recheck the exact revision at publication. [Chord engine skill](../../.agents/skills/dinaricchords-chord-engine/SKILL.md)
2. Add `/api/v1/contributions` drafts and submission commands and `/api/v1/moderation` review. Model Draft → Pending Review → Approved, Changes Required, or Rejected. A separate publish action moves an approved revision into public use once rights checks pass. Persist the reviewer, time, decision, and exact revision ID. A later edit creates a new revision that requires review. Provide revision history only through explicitly authorized contracts.
3. Give authorized administrators workflows to record rights, restrict access, and initiate a takedown. Include content reporting and a review queue if reporting is in the MVP. Implement publication and takedown commands as atomic database operations. Use an expected version or equivalent concurrency check so a stale approval or publish returns a conflict, and make retries safe. Expand the schema with approval evidence, auditable rights and audience rules, and a published revision reference. Preserve the current single-publication invariant throughout migration. Backfill from verified evidence, preserve historical payloads, and hold legacy content with unknown rights out of production publication.
4. Record a durable publication or takedown event in the same transaction. Use an idempotent hosted worker to update the search projection and refresh web output or invalidate caches after commit. Track failures, retry safely, and use content versions to prevent an old event or export from restoring revoked content. Carry recorded territorial restrictions through every enabled public representation and its cache policy. Disable shared caching for credentialed and private responses.
5. Prove that takedown removes affected detail pages, search results, sitemap entries, and public payloads at the origin and CDN. For static export, validate how deployment, direct access to prior export assets, and cache purging satisfy the agreed visibility window. Use request-time serving or access checks where the static pipeline cannot satisfy that window. Use the published-after-build and missing-slug cases to complete ADR-007’s rendering and freshness evaluation. [SEO proof of concept](../../.agents/skills/dinaricchords-universal-ui/references/seo-poc.md)

**Exit criterion.** A contributor can submit an original test arrangement and an authorized reviewer can approve and publish the exact revision with recorded rights. Tests prove private drafts and uncleared revisions stay private, competing writes preserve one published revision, and a takedown meets the agreed visibility window on all public surfaces.

### 6. Release and rehearse recovery

1. Build CI/CD stages for .NET restore, build, unit, architecture and PostgreSQL integration tests, migration verification, OpenAPI generation and diffing, client typechecking, and `pnpm build:web` against the test API. Publish versioned images and the reviewed migration artifact after checks pass.
2. Use expand, backfill, switch, and contract steps for schema changes that affect existing data. Rehearse the upgrade on a populated copy with both app versions where rollout overlaps. Check row counts, IDs, slugs, constraints, and public visibility before switching. Make backfills resumable. Generate reviewed idempotent migration SQL and apply it once with migration credentials before deploying the dependent API. [Microsoft EF Core migration guidance](https://learn.microsoft.com/en-us/ef/core/managing-schemas/migrations/applying)
3. Verify end-to-end trusted proxy handling and HTTPS scheme, forwarded client IPs for rate limiting, strict origin TLS, certificate renewal and safe reload, health probes, and public/private cache behavior. Use structured Serilog logs and OpenTelemetry for request, database, and worker diagnostics. Track API failures, latency, projection lag, publication job failures, and readiness without logging tokens, sensitive user data, or private ChordPro.
4. Exercise off-site PostgreSQL backup and restore into an isolated database. Record the restore point and elapsed recovery time. Keep a previous API image and NGINX config, and verify schema compatibility before reverting an image. Prefer a tested forward fix after an incompatible migration. If restore is required, account for writes after the restore point and replay or reconcile publication and takedown events before reopening traffic. Ensure rollback cannot reintroduce revoked content through the web export or caches.

**Exit criterion.** Staging verifies the upgraded catalog and consumer contracts, authenticated and anonymous routing, publication and takedown, HTTPS and proxy behavior, and recovery. Publish real content only after the corresponding rights records and release criteria are confirmed.

## Decisions to record during implementation

| Decision | Before | Evidence or choice needed |
| --- | --- | --- |
| Backend stack and module boundaries, ADR-003–005 | Accepting Phase 1 as the baseline | Validate the pinned SDK, packages, migrations, and boundary rules on a clean checkout. Keep the ADRs proposed until acceptance is recorded in `docs/adr/`. |
| Catalog model and MVP scope | Before expanding the corresponding contracts | Preserve the current primary artists and canonical slugs. [ADR-012](../adr/012-public-catalog-eligibility.md) permits metadata-only listings. Confirm multi-artist, album, genre, and Collections scope when their slices are scheduled. |
| Search baseline, ADR-009 | Releasing Phase 3 | Confirm PostgreSQL extension availability, regional ranking fixtures, and measured latency at expected volume. |
| Authentication integration | Implementing Phase 4 client flows | Demonstrate the mobile callback, web cookie and CSRF flow, and role enforcement through the staged topology. Record the chosen origin and session design. |
| ChordPro and publication, ADR-006 and associated workflow | Enabling contributions or publishing real content | Approve the supported subset, rights and territorial enforcement, publish authority, audit requirements, and takedown window. |
| Web rendering and deployment, ADR-007, ADR-008 and ADR-011 | Public production rollout | Confirm publication freshness, takedown behavior, direct HTML and sitemap correctness, compatibility with origin TLS and proxy routing, and tested recovery. |

## Implementation verification

- Phases 1 and 2 passed local verification with SDK 10.0.404. The Release build had zero warnings and errors. All 13 backend tests passed, including the upgrade from a populated initial schema to the artist-alias migration on disposable PostgreSQL 18.
- OpenAPI and Orval generated identical artifacts on consecutive runs. The generated client and Expo app passed TypeScript checks, and all four chord tests passed.
- The API-backed Expo export used the generated route helpers. It rendered the preferred live arrangement and omitted the metadata-only song from the static chord pages and sitemap.
- Phase 3 passed regional search, stale projection, fresh migration, and populated-upgrade checks. A local NGINX and PostgreSQL rehearsal verified HTTPS, public HTML, sitemap, an unknown-route 404, the runtime role's DDL restriction, and backup and restore. The indexed search query was inspected on a synthetic 25,000-song catalog. [Staging runbook](staging-release.md)
- Phase 4 passed the web OIDC callback, credentialed CORS, cookie CSRF, native PKCE and logout, account ownership, administrator assurance, email confirmation and password reset with a test sender, and restart and certificate rotation. The full backend suite passed 17 tests. The OpenAPI client and Expo adapters passed TypeScript checks. [Identity decision](../adr/013-first-party-identity.md)
- The active deployment target is localhost in Docker. The running stack passed the API-backed Expo export, localhost canonical and sitemap URLs, search, registration, confirmation and recovery through Mailpit, web OIDC sign-in, CSRF, preferences, and logout. External staging, Cloudflare, Certbot, native-device and hosted CI verification are deferred. [Local Docker setup](../../README.md#lokalni-docker-stack) · [Local origin decision](../adr/014-local-docker-origin.md)
