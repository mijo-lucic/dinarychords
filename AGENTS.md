# DinaricChords development rules

## Architecture and scope

- Use the checked-in code and manifests to establish what exists. The workspace copy of `../Architecture Overview Plan.md`, when available, describes the v0.3 target. Use later accepted decisions in `docs/adr/` when they supersede the plan.
- React Native with Expo and React Native Reusables are accepted decisions. The target is one TypeScript app for iOS, Android, and web. Today `apps/universal` is a web-only Expo Router demo with static export, and `packages/chords` is the framework-independent package `@dinaric-chords/chords`.
- The ASP.NET Core modular monolith, PostgreSQL, and Cloudflare → NGINX → Kestrel deployment are proposed architecture. Final web rendering depends on the SEO proof of concept. Keep proposed components and roadmap items within the scope of the requested work. Record material changes to a platform, API contract, module boundary, storage model, or deployment topology in an ADR when making that decision.

## Implementation rules

- Keep routes focused on navigation and composition. Share features and design tokens across platforms. Isolate DOM and native APIs behind platform-specific components or adapters.
- Keep ChordPro parsing, formatting, and transposition in the shared package. Preserve the source arrangement and make playing changes such as transposition local to the client. When the backend is implemented, validate contributions there before storage and publication.
- For backend work, put rules and persistence ownership in the responsible business module. Expose resource-oriented versioned REST contracts through OpenAPI. Regenerate the TypeScript client from the contract when a generator is available.
- Enforce role, ownership, revision, and publication rights on the server. Public catalog reads, search, sitemaps, and shared caches may expose only published content cleared for that audience. Use original or cleared content for demos, fixtures, and tests.
- Keep credentials, tokens, TLS private keys, and sensitive user data out of source, fixtures, and logs. Keep production changes scoped to the authorized environment.

## Verification

Use the Node.js requirement and pnpm version declared in the root `package.json`. Run checks from this repository root.

| Change | Relevant checks |
| --- | --- |
| Chord engine | `pnpm test` for the package. Run `pnpm typecheck` when changing types or exports consumed by the app. |
| Expo app | `pnpm typecheck`. Run `pnpm build:web` for changes to web routes, rendering, bundling, or shared code consumed during export. |
| Public routes or publication | Verify the actual response, visibility, and cache behavior at the affected boundary. |

Use each new component's own build and tests once it exists. Report which checks ran and which platform, service, or deployment behavior remains unverified.

## Skills

| Use when working on | Skill |
| --- | --- |
| An architecture decision, proposal, or boundary review | [`$dinaricchords-architecture`](.agents/skills/dinaricchords-architecture/SKILL.md) |
| Expo screens, shared UI, platform adapters, or public SEO | [`$dinaricchords-universal-ui`](.agents/skills/dinaricchords-universal-ui/SKILL.md) |
| ChordPro parsing, notation, transposition, or capo | [`$dinaricchords-chord-engine`](.agents/skills/dinaricchords-chord-engine/SKILL.md) |
| Backend modules, REST contracts, EF Core, or search | [`$dinaricchords-backend-slice`](.agents/skills/dinaricchords-backend-slice/SKILL.md) |
| Contributions, moderation, rights, or public visibility | [`$dinaricchords-content-workflow`](.agents/skills/dinaricchords-content-workflow/SKILL.md) |
| Docker Compose, NGINX, Cloudflare, or TLS deployment | [`$dinaricchords-nginx-deployment`](.agents/skills/dinaricchords-nginx-deployment/SKILL.md) |
