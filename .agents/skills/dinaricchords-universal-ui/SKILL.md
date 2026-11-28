---
name: dinaricchords-universal-ui
description: Build or review DinaricChords Expo Router screens, React Native Reusables UI, platform adapters, and public web routes. Use for responsive catalog experiences, web-only editing, and the Expo Web SEO proof of concept.
---

# Build a universal frontend change

1. Start in `apps/universal` and inspect the route, `app.json`, app dependencies, and existing shared code. The current demo declares `platforms` as `web` and uses static web export. Keep changes compatible with the targeted runtime and describe native behavior as unverified until exercised on native.
2. Compose screens from feature components and reuse design tokens for color, spacing, typography, radius, and themes. Keep responsive layouts usable on their own platform. Verify the relevant keyboard and focus behavior on web, accessible labels, and touch interaction for native changes.
3. Isolate CodeMirror or other DOM-only APIs behind a `.web` component or adapter. Keep creation, editing, moderation, and administration in the planned web experience. The server enforces authorization when those endpoints exist.
4. Use the generated OpenAPI client when available. Use TanStack Query for remote data and invalidation and reserve Zustand for shared client state when those libraries are present or part of the requested feature. Keep current demo fixtures usable without an API. Version or configuration changes should preserve compatibility across Expo, React Native, NativeWind, and the component primitives in the same workspace.
5. Exercise the route through its normal entry point. Check loading, empty, error, and access states that the feature can reach. Follow the repository checks in `AGENTS.md`. For an export-sensitive change, inspect the built page in addition to the development server.

For public catalog routing or a rendering decision, use the [SEO proof of concept](references/seo-poc.md) to collect evidence for ADR-007.
