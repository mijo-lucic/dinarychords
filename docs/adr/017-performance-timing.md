# ADR-017 Performance timing for chord arrangements

**Status** Proposed

## Context

One song can have several live arrangements with different intros, repeats and tempos. The existing [submission workflow](015-catalog-submissions.md) already carries ChordPro from drafts through review to an [arrangement revision](../../backend/src/Modules/Arrangements/Domain/ArrangementRevision.cs). Both [live read paths](../../apps/universal/src/features/catalog/live-song-page.tsx) supply that source to the viewer. The current [parser](../../packages/chords/src/index.ts) stores named metadata in a map, which loses repeated values such as the bar count of each verse.

## Options

| Option | Trade-off |
| --- | --- |
| Store a duration on the catalog song | Simple lookup, but all arrangements inherit one duration and section timing has no revision identity. |
| Add typed timing data alongside every revision | Easy to query and version independently. Requires changes to draft storage, retries, moderation, publication, both API projections and generated clients. Revisit if timing becomes searchable. |
| Store optional directives in the reviewed source | Follows the existing revision and delivery paths. Requires ordered parsing and matched validation. Third-party editors may discard custom directives. |

## Recommendation

Use optional DinaricChords directives in the reviewed arrangement. Keep performance overrides local to the running viewer. A separate TypeScript timing reader should share the ordered source scan with the existing parser while preserving the existing public parse result. Keep controls, clocks and viewport measurements in the Expo feature. The [implementation plan](../architecture/smart-song-reading-implementation-plan.md) specifies the two automatic modes.

Proposed grammar for a first release, using an original four-bar example with a two-bar intro at 120 BPM in 4/4.

```text
{dc_duration: 12}
{dc_bpm: 120}
{dc_meter: 4/4}
{start_of_verse}
{dc_hold_bars: 2}
{dc_bars: 4}
[Am]Morning on the [G]hill
[F]Windows open [C]wide
{end_of_verse}
```

- Allow each global directive once before the first section or musical line. Duration is whole seconds from 1 to 86,400 including holds. BPM is an integer from 20 to 300 in the meter's displayed pulse unit. Accept 2/4, 3/4, 4/4 and 6/8. Fields are optional. Missing values limit mode selection.
- Allow one `dc_bars` (1–1,024) and one `dc_hold_bars` (0–1,024) after each explicit verse or chorus opener and before its first musical line. The hold precedes the section and is additional to its bars. Omission means no hold. For implicit verses, offer to insert explicit section boundaries with a preview before adding bar counts. Do not attach counts to empty sections. Keep occurrence order and never expand repeats implicitly.
- Compare directive names case-insensitively. Reject duplicate, misplaced or invalid recognized values in new submissions. Keep other directives compatible with the existing validator. Preserve the 32,000-character source limit. Drafts can be incomplete. For existing public content, discard invalid timing and retain the readable sheet. Playback, rate changes and transposition never rewrite source.

## Consequences and adoption

No schema migration, backfill, new public arrangement fields or continuous backend connection is needed. Timing inherits [public eligibility](012-public-catalog-eligibility.md) and [chord page visibility](016-live-chord-pages.md). Any future provider lookup is a separate optional contract, independent of publishing and scrolling. Reverting the UI leaves the directives in the source. Existing clients ignore them when rendering lyrics.

Before adoption, check for existing uses of the proposed names in permitted test or staging data. Verify the same valid and invalid fixtures in TypeScript and .NET, including CRLF normalization, repeated occurrences, incomplete drafts, direct submission, moderation and legacy reads. Confirm an older viewer renders the same lyrics and chords with or without timing. Verify the worked example in the plan on real devices before releasing the opt-in automatic modes.
