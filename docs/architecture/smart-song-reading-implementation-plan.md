# Hands-free song reading for live performance

**Proposed first release · Expo web on phones, tablets and desktop**

A guitarist opens a song, chooses **Perform**, sets the expected length or taps the band's tempo, and starts a count-in. The sheet stays still through the intro, brings each upcoming phrase into view, holds during marked solos and leaves the last chords on screen. The guitarist can finish a rehearsed arrangement without touching the device again.

Start with **Timed** scrolling for any existing sheet. Add **Musical** scrolling for arrangements with tempo, meter and bar counts in the same release. Keep **Manual** available throughout. Both automatic modes predict a rehearsed performance. They cannot hear a slower chorus, an extra repeat or an early ending. A performer can correct the position with a keyboard or compatible foot pedal. Microphone following and face gestures come later.

## What the performer sees

| Mode | Required input | How it moves |
| --- | --- | --- |
| Manual | None | Ordinary scrolling plus previous/next section. Default when opening a song. |
| Timed | Performance length, entered as minutes and seconds or measured during rehearsal | Spread the playing time across the written lines. Show **Estimated** when there is no bar map. |
| Musical | BPM, meter and bars for every section | Schedule section starts and instrumental holds in bars. Allow tap tempo before starting or while playing. |

1. **Prepare.** Offer Perform beside transposition only when a sheet is available. Open a dedicated reading view with the selected key, a fixed control strip, the current and next section, and remaining time. Show the available modes and explain any missing inputs. Use the performer's session settings first, then the arrangement defaults. Never start on page load.
2. **Count in.** Offer off, a short countdown in seconds or one bar when tempo and meter are known. Show large silent pulses. Start song time at zero after the countdown. An intro belongs inside the song. A count-in is extra.
3. **Play.** Keep Pause, Resume, slower/faster, previous/next section and Exit within reach. Use 5% rate steps with a reset. Support Space for pause/resume and Page Up/Down for section changes from keyboard-emulating pedals. Capture shortcuts only in Perform, outside editable fields and focused controls. Ignore key repeats. Provide a visible focus indicator, localized labels, 44 px minimum targets and a manual option for reduced motion.
4. **Recover.** A deliberate drag or wheel gesture immediately pauses automation. On release, offer Resume from the nearest visible line. A pedal section jump seeks to that occurrence and continues if already playing. Changing speed preserves the current phrase. Stop resets to the beginning. Finish holds the last page until an explicit restart or exit.
5. **Stay on stage.** Once loaded, scrolling must survive loss of connectivity. Offer screen wake lock where supported, show when unavailable and release it on exit. Pause when the tab is hidden or the device sleeps. Resume explicitly without jumping ahead. Close all timers and listeners on navigation or source replacement. Keep performance settings in memory for this session.

## Timing and rhythm

The shared engine builds a sequence of timed **occurrences** in written order. Each carries its section index, line index where applicable, start and end time, and optional hold. The renderer separately measures their positions. A wrapped line is still one musical line. Repeated choruses have distinct indices even when the words match.

### Timed

Use a positive length `D` in seconds. With no map, divide `D` evenly among the nonempty source lines, including chord-only lines. Ignore comments, headings and blank lines. For example, 40 lines over 200 seconds gives five seconds per line on every device. If the performer enters an intro or ending in seconds during setup, reserve those holds first and divide the remainder. Require a positive remainder.

With a complete bar map, use each span's share of total bars as its share of `D`, including mapped holds. Use only one source of holds at a time. If length is unknown, offer a rehearsal stopwatch in manual mode. Start on the first downbeat and stop after the ending to populate the session length. The editor can also use this timer to set a default.

For automatic duration entry without an external service, let the artist select their own rehearsal audio or video file. Read its duration locally in a web adapter, release the file reference, and suggest the length for confirmation. Allow trimming silence or spoken introductions before applying it. Never upload the recording. If the browser cannot read a finite positive duration, leave the previous value untouched.

### Musical

- Define the pulse explicitly in the UI. In 3/4 and 4/4 count quarter notes. In 6/8 count two dotted quarters per bar. Start with these meters and 2/4. Label the tap unit so 6/8 at 60 BPM yields a two-second bar. Defer meter changes and irregular groupings until the editor can express them.
- Compute `secondsPerBar = 60 × pulsesPerBar / BPM`. Multiply by each section's bars and divide that span equally among its lines. Hold the upcoming entry in view through an instrumental gap. A written instrumental chord passage can instead occupy its own timed lines. The section boundaries follow the map. Phrasing within a section remains approximate.
- BPM and meter alone cannot locate a lyric. Offer **Estimate bars** when a length and pulse are available. Round the total length divided by seconds per bar, subtract known holds and assigned bars, then allocate the remainder to unassigned sections by line count. Give each at least one bar, distribute leftovers by largest fractional remainder in written order, and require preview and confirmation. If too few bars remain, keep Timed available. Never infer beats from chord density.
- Echo both predicted and entered lengths when they differ. Choosing Musical honors the BPM. Choosing Timed fits the entered length. Show both end times before starting and keep that choice explicit. For tap tempo use the median of the last four valid intervals after at least three taps, reset after a gap over three seconds and reject out-of-range results. Recalculate only future progress from the current beat.

**Rehearsal example.** At 96 BPM in 4/4 a bar lasts 2.5 seconds. The following 80-bar performance lasts 3:20. A one-bar count-in adds 2.5 seconds before the timeline starts.

| Occurrence | Bars | Starts | Ends |
| --- | ---: | ---: | ---: |
| Intro hold | 4 | 0:00 | 0:10 |
| Verse 1 | 16 | 0:10 | 0:50 |
| Chorus 1 | 12 | 0:50 | 1:20 |
| Verse 2 | 16 | 1:20 | 2:00 |
| Solo hold | 8 | 2:00 | 2:20 |
| Chorus 2 | 12 | 2:20 | 2:50 |
| Chorus 3 | 12 | 2:50 | 3:20 |

If the band switches to 120 BPM at the start of the solo, the remaining 32 bars take 64 seconds. Finish at 3:04 without moving the sheet at the tempo change. Use this as a deterministic test.

## Implementation sequence

### 1. Prove duration-only scrolling in the existing viewer

- Add a pure TypeScript timeline builder in [packages/chords](../../packages/chords/src/index.ts). Consume the existing ordered sections. Keep the playback controller and platform adapters in [the Expo catalog feature](../../apps/universal/src/features/catalog/). Start with session duration and the rehearsal timer. No backend dependency.
- Keep [SongPage](../../apps/universal/src/features/catalog/song-page.tsx) and [ChordViewer](../../apps/universal/src/features/catalog/chord-viewer.tsx) responsible for opening Perform and sharing transposition. [PublicPage](../../apps/universal/src/components/public-page.tsx) scrolls the footer with the body. Give Perform a single sheet-only scroll surface in a full-screen overlay. Restore focus and normal page position on exit. Add optional measurement callbacks to [ChordSheet](../../apps/universal/src/features/catalog/chord-sheet.tsx) without enabling playback in editor previews.
- Model ready, counting in, playing, paused and finished states. Use a monotonic clock with a saved position, start timestamp and rate. Sample elapsed time on each animation frame in a web adapter. Never accumulate pixels per tick. Re-anchor before any rate change, pause or seek. Ignore scroll events caused by the controller itself.
- Place each active line near the upper third of the usable viewport, leaving room to read ahead. Interpolate between measured line anchors and clamp to the sheet bounds. For holds, keep the target fixed at the next entry or last page. Ensure tall wrapped lines can be read through their full height. If the sheet fits, run the clock without movement. On rotation, font load, resize or transposition, remeasure and restore the current occurrence and fractional progress.

**Exit check.** An original long demo sheet runs from count-in to finish on phone and desktop with no touch, network requests or footer scrolling. Manual scrolling takes control immediately. Loading another song leaves no playback running.

### 2. Save optional timing when adding a song

Use the existing `/dodaj-pjesmu` submission and draft flow as the library entry point. Existing published songs can use session overrides immediately. A personal songbook and editing published revisions are separate work. See [proposed ADR-017](../adr/017-performance-timing.md).

- Add an optional **Performance timing** panel to [SubmitSongPage](../../apps/universal/src/features/catalog/submit-song-page.tsx) with duration, rehearsal timer, local file import, BPM, meter and a list of sections in source order. Allow bars and an optional hold before each section. Preview the predicted start times and total. A repeated chorus must be written out for each pass. Add a duplicate-section action so authors can do this without copying text by hand.
- Use the ChordPro source as the saved value. Apply field edits as targeted directive changes and reparse raw edits. Preserve unrelated source, caret and line endings. Flag conflicts or invalid entries inline. Exercise [autosave](../../apps/universal/src/features/catalog/use-draft-autosave.ts) and direct submissions. Summarize timing in [moderation](../../apps/universal/src/features/catalog/review-submissions-page.tsx) alongside the exact source under review.
- Add shared valid/invalid examples for TypeScript and [server validation](../../backend/src/Modules/Arrangements/Application/ChordProSubmission.cs). Permit incomplete private drafts. Enforce the proposed limits on both submission paths and before publishing pending legacy submissions. Keep approval, rights, retry and draft version checks intact. Localize controls and validation in all supported locales.

**Exit check.** A guest submission and a musician's reopened draft both retain timing through review. The cleared revision yields identical timing by slug and by ID. A metadata-only song has no Perform action. Old untimed arrangements remain playable.

### 3. Add Musical mode and rehearse on devices

Implement the bar calculations, estimated map preview, count-in, tap tempo, section navigation and pedal bindings above. Route all controls through the same controller. Rehearse the example at both speeds and test an added chorus by jumping back one occurrence. Release Timed and Musical together after the stage checks below.

### 4. Optional YouTube duration lookup

Keep this integration independently switchable. In setup, accept a pasted video link and extract a single video ID locally. Propose a rate-limited `GET /api/v1/youtube-videos/{id}/duration` for guests and musicians. Validate the ID, use a fixed Google endpoint with a server-only key and short timeout, and fetch only metadata. [YouTube videos.list](https://developers.google.com/youtube/data/reference/rest/v3/videos/list) accepts an ID and requested parts. Parse [contentDetails.duration](https://developers.google.com/youtube/data/reference/rest/v3/videos) as ISO 8601, including hours.

Show the attributed video length separately from the performer's planned duration. A video may include speech or credits. Keep the lookup transient and exclude links, keys and provider data from drafts, logs and public revisions. Review [YouTube developer policies, especially III.E.4](https://developers.google.com/youtube/terms/developer-policies) before enabling lookup or using returned data for timing. Keep automatic prefilling, derived calculations and persistence of API values disabled unless the intended use is cleared. Manual entry and rehearsal timing ship independently.

Return seconds with `no-store` on success. Handle invalid IDs (400), missing or unavailable videos (404), live or indeterminate duration (422), throttling (429) and provider failure (503) with problem details and manual fallback. Discard stale responses after a song or input change. Never fetch arbitrary submitted URLs, download media or call YouTube during performance.

## Verification and rollout

| Check | Pass condition |
| --- | --- |
| Engine and controller | Fake-clock tests cover the table above, 6/8, missing timing, holds, repeated sections, seeking, pauses, frame stalls and rate changes. After ten simulated minutes the sampled position agrees with elapsed time within one frame at 60 Hz. |
| Reading | On a phone and tablet in both orientations, the next ordinary line is visible at least one beat early where space allows. Verify the first and final lines, a one-screen sheet, a very long wrapped line, dark theme, keyboard focus and no uncontrolled movement after resume. |
| Real rehearsal | Play a steady song, a 6/8 song and one with a solo and repeated chorus. Record missed entries and corrections manually. Target zero forced hand scrolls on the prepared runs and recovery from a deliberate extra repeat with one pedal action. Adjust the reading position using performer feedback. |
| Catalog | Check drafts, revision clearance, rejection, withdrawal, demo export and both live routes. Previously published untimed or malformed timing must never break lyric rendering. Test lookup failure with a stub provider. |

Run `pnpm test`, `pnpm typecheck`, `pnpm build:web` and `dotnet test backend/DinaricChords.slnx` with Docker available. The root test script currently covers only the chords package. Add a controller test command to the workspace and CI. For the optional endpoint regenerate and typecheck `@dinaric-chords/api-client` using its `generate` and `typecheck` scripts. Verify playback from the exported demo and the live API-backed deployment. Ship server validation before authoring. Disable Perform and lookup independently if needed. Existing readers can still display the underlying sheet. Native iOS and Android verification awaits native builds.

## Later hands-free inputs

- **Microphone following.** First test tempo tracking in rehearsal without moving the screen. Then compare detected beats and chord changes against the current song's occurrence sequence, including silence, crowd noise, transposition and ambiguous repeats. Measure beat error, wrong-section jumps and recovery time against marked performances. Allow small confident corrections, keep the timed prediction on uncertain input and require explicit confirmation for ambiguous jumps.
- **Face gestures.** Calibrate deliberate gestures for next, previous and pause/resume. Require a hold, return to neutral and cooldown. Test ordinary singing, looking down at the instrument, glasses and stage lighting. Measure missed actions and accidental turns before enabling live control.
- Both use explicit opt-in, visible capture status and on-device processing with no retained recordings. Stop capture on backgrounding, exit or explicit disable. Pause microphone capture with the song. Keep the camera active while paused only if gesture resume is explicitly enabled. Permission denial leaves the existing controls usable. Manual actions always take priority. Neither sensor is requested in the first release.
