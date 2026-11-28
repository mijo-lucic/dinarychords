---
name: dinaricchords-chord-engine
description: Change the DinaricChords shared ChordPro parser, transposition, chord notation, or capo behavior. Use for musical correctness and compatibility of the viewer and editor preview.
---

# Extend the shared chord engine

1. Inspect `packages/chords/src/index.ts`, the package tests, and the app callers before changing an export. The demo parser expects `title`, `artist`, and `key`. Its result maintains section order and places chord tokens alongside lyric segments. Extend the supported ChordPro subset for the requested case and preserve its observable contract unless the task changes it.
2. Keep transformations pure TypeScript. Model root, quality, and slash bass independently. Transpose root and bass by the same interval, preserve quality and extensions, and keep lyric text and alignment intact. Derive the displayed arrangement from the source and current controls so resetting restores the original. Treat capo and transposition as separate inputs when both are in scope.
3. When introducing notation conversion, give input an explicit notation mode where `B` is ambiguous. Use unambiguous internal pitches. International `B` corresponds to regional `H`. International `B♭` corresponds to regional `B`. Apply the requested accidental spelling and notation consistently to key, root, and bass at the display boundary.
4. Preserve existing behavior for zero or whole-octave offsets and unknown chord tokens unless your task explicitly changes it. For parser changes, decide how unsupported directives and malformed input surface to both the viewer and editor. Keep tolerant preview behavior distinct from server validation for storage and publication.
5. Cover the changed behavior with a focused regression when existing coverage misses it. Relevant cases include adjacent chords, CRLF and LF, accented lyrics, slash chords, enharmonic spelling, and negative intervals. Use `pnpm test`, then run `pnpm typecheck` for changes to the shared contract. Exercise the viewer or editor if its rendering or interaction changes.
