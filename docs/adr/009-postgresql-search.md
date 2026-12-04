# ADR-009 PostgreSQL catalog search

**Status** Proposed

Search owns an indexed projection in the `search` schema. PostgreSQL maintains one document for each source artist, alias, and song in the same transaction as the catalog write. This supports the existing catalog import path and keeps aliases separate from song documents. An explicit rebuild is available for upgrades and repair.

Index and query text use the same PostgreSQL normalization function. The `simple` text search configuration matches tokens and `pg_trgm` adds typo matches. Exact matches and song-title matches receive the largest ranking weight. Results use a stable ID tie break. The display fields come from Catalog with original spelling intact.

Eligibility comes from the current catalog records. A document participates only when its source text still matches and the relevant song or artist is public. Chord availability comes from currently published, cleared Arrangements revisions. A PostgreSQL projection keeps source updates and search visibility in one database. A separately refreshed index would require a second publication and recovery mechanism.

Verify with regional relevance fixtures, the stale-document withdrawal case, and a query plan for representative staging volume. [Public eligibility decision](012-public-catalog-eligibility.md) · [PostgreSQL full-text search](https://www.postgresql.org/docs/18/textsearch.html) · [PostgreSQL trigram search](https://www.postgresql.org/docs/18/pgtrgm.html)
