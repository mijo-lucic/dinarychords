# ADR-015 Catalog submissions

**Status** Proposed

Guests and signed-in Musicians can send a new song and a ChordPro arrangement through `POST /api/v1/song-submissions`. The server validates the material and records the contributor when signed in. Every accepted submission attests to publication rights. A client-generated UUID makes retries safe for the same contributor and content. The queue records the submitted content, review decision, reviewer, and review time.

An MFA-authenticated System Administrator can publish a pending submission after confirming the publication rights for its exact arrangement, or reject it. Publication creates the catalog song and its cleared arrangement in the same transaction as the review decision. A unique artist and song slug pair prevents duplicate or overwriting publication. Existing catalog records, including metadata-only songs, retain their visibility rules. Guest submissions enter the same review queue as Musician submissions. This lets guests contribute without granting anonymous write access to the public catalog.

The Expo catalog and search use live API reads to link a newly approved song before the next static export. `/pjesma?id=…` reads the published song and arrangement and uses `noindex`. Stable `/akordi/<artist>/<song>` pages and the sitemap gain the song on the next API-backed export. This keeps direct requests for missing static pages on the existing HTTP 404 path. Verify the live catalog before and after review, then verify the song page and sitemap after export. [Public eligibility](012-public-catalog-eligibility.md)
