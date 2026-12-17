# ADR-012 Public catalog eligibility

**Status** Accepted

Public catalog and search may show cleared, published song metadata before a chord arrangement is published. A related artist can appear when it has an eligible song. This preserves the existing song API behavior and lets users discover songs whose chord contributions are still pending.

Public arrangement responses and chord pages require a published, cleared revision. Catalog and Search must check authoritative metadata visibility before returning or ranking results. A draft or uncleared revision cannot make the chord content public. Phase 5 adds auditable rights decisions and takedown behavior to the existing publication flags. [Live chord pages](016-live-chord-pages.md)

Requiring a public arrangement for all song listings would align every result with a chord page, and would hide existing metadata-only entries. Public catalog and search clients can instead show metadata-only results and link to chord pages when a public arrangement is available. Verify both states in API, search, and static export checks. [Implementation plan](../architecture/dotnet-backend-implementation-plan.md)

The artist directory reads the published song count and supports filtering by artist name through `GET /api/v1/artists`. Profiles resolve public slugs through `GET /api/v1/artists/by-slug/{slug}`. The artist's song page includes the original key of the first public arrangement when one exists. Expo exports artist profiles from published song metadata and refreshes both screens from the public API in the browser. Artists published after an export are available through `/izvodjac?slug=…`. Their canonical static profiles and sitemap entries appear after the next export and deployment.
