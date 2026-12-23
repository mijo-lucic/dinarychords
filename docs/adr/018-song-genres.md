# ADR-018 Song genres

**Status** Proposed

## Context

Contributors can assign several genres to a song. Genre metadata belongs to the Catalog and follows the [submission workflow](015-catalog-submissions.md) through review and publication.

## Options

| Option | Trade-off |
| --- | --- |
| Store genre labels with each song | Keeps genre assignment within the existing submission. Cross-song labels can diverge in spelling. |
| Use a shared genre vocabulary and a song-to-genre relation | Provides reusable genre identities and supports curated browsing. Requires vocabulary management and a way to handle new or renamed genres. |

## Decision

Store up to 10 optional genre labels of up to 50 characters each in PostgreSQL text arrays on song drafts, submissions and songs. Trim labels and deduplicate them case-insensitively while preserving the first spelling and order. Publish the reviewed labels in the same transaction as the song and arrangement.

Add `genres` arrays to the relevant v1 read responses. Existing rows begin with empty arrays. On draft writes, omission or null preserves saved labels and an empty array clears them. On direct submissions, omission or null creates an empty list. Explicit genre changes are included in retry matching.

The catalog's `GET /api/v1/songs` accepts an optional `genre` query parameter. The default is a case-insensitive substring match. The catalog dropdown sets `exactGenre=true` to match a whole label. Apply this filter alongside the artist filters before pagination.

`GET /api/v1/songs/genres` lists labels from published songs in case-insensitive order, with one display spelling per case-insensitive label. It uses the catalog's page and page-size parameters. The dropdown falls back to the exported catalog snapshot when the endpoint is unavailable.

## Adoption

Apply the additive migration before deploying the updated API. Verify upgrades with preexisting catalog and submission rows and verify that multiple labels survive draft saves, review and public reads. An application rollback can leave the columns in place to retain assigned labels.
