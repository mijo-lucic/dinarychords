# ADR-016 Live chord pages

**Status** Proposed

Static chord pages contained a copy of the preferred public arrangement from export time. A browser refresh could keep displaying a withdrawn revision, and a newly published song had no canonical page until the next deployment.

Keep the existing canonical `/akordi/{artistSlug}/{songSlug}` URLs. On a direct request, ASP.NET Core checks whether the song has a public arrangement. NGINX serves a shared Expo document for an eligible song and returns an HTML 404 otherwise. The page fetches the preferred public arrangement by both slugs through the versioned API. The public revision check applies to the page, JSON response and dynamic chord sitemap. These resources use `Cache-Control: no-store`. The deployment export contains song metadata and the shared document, while the offline Expo demo keeps its original fixtures.

The published arrangement, canonical metadata and chord viewer now render in the browser after the API responds. This retains the Expo viewer and avoids copying the chord renderer to the server. Raw page HTML no longer has the per-song content of the static export. Staging verification must cover indexing and link previews before this approach is adopted as the final SEO rendering strategy.
