---
name: dinaricchords-backend-slice
description: Design or implement a DinaricChords ASP.NET Core backend slice, versioned REST contract, PostgreSQL migration, or regional catalog search change. Use for backend and OpenAPI ownership work.
---

# Build a backend slice

1. Confirm the feature and the current repo structure. The v0.3 target uses ASP.NET Core 10, EF Core, and PostgreSQL in a modular monolith. If the backend is absent, introduce the minimum structure required by the requested slice.
2. Place the use case in its owning module. Catalog owns song and artist metadata, Arrangements owns chord arrangements and revisions, and Search owns discovery queries. Identity, Collections, Contributions, Moderation, and Administration own their respective policies and workflows. Put entity rules in the domain and keep the endpoint responsible for transport. Use explicit application contracts across modules and preserve ownership of writes.
3. Keep resources under the applicable versioned API route, with `/api/v1` as the v0.3 baseline. Specify authorization, response and error shapes, and collection ordering or pagination as needed. Check compatibility with released clients. Update OpenAPI and regenerate the Orval client once generation exists. Build consumers against the generated contract.
4. Put mutation boundaries around the business invariant. For retried or concurrent writes, decide how duplicate requests or stale state are handled. With schema changes, check the migration against both an empty database and representative pre-change data. Account for application compatibility during rollout and define how to recover from a failed migration or backfill.
5. For catalog search, normalize query and indexed data consistently. Use PostgreSQL FTS and `pg_trgm` as the proposed baseline. Preserve diacritics in display data and cover `Đ`/`Dj`, Cyrillic transliteration, aliases, and typo matches. Apply visibility constraints before ranking or paging.

For identity work, the proposed baseline uses ASP.NET Core Identity and OpenIddict with OIDC. Use authorization code with PKCE and SecureStore for mobile credential handling. For cookie-based web sessions, use secure HttpOnly cookies and protect state-changing requests against CSRF. Enforce role and resource policies at the backend boundary.

Verify the domain behavior with the existing test framework. Exercise changed SQL, migrations, and API policies against PostgreSQL when available. Test authorization and compatibility at the endpoint for changed contracts. Report evidence for migrations and API generation separately from the app build.
