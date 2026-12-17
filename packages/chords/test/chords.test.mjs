import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isChordProChord, parseChordPro, parseChordProDocument, transposeChord } from '../src/index.ts';

test('parses section and chord positions while preserving the lyric', () => {
  const song = parseChordPro([
    '{title: Demo}',
    '{artist: Demo izvođač}',
    '{key: Am}',
    '{start_of_verse}',
    'Kad [Am]upale se [F]fenjeri',
    '{end_of_verse}',
    '{start_of_chorus}',
    '[C][G]Svanut će',
    '{end_of_chorus}',
  ].join('\r\n'));

  assert.equal(song.title, 'Demo');
  assert.equal(song.artist, 'Demo izvođač');
  assert.equal(song.key, 'Am');
  assert.deepEqual(song.sections, [
    { kind: 'verse', lines: [[
      { chord: undefined, lyric: 'Kad ' },
      { chord: 'Am', lyric: 'upale se ' },
      { chord: 'F', lyric: 'fenjeri' },
    ]] },
    { kind: 'chorus', lines: [[
      { chord: 'C', lyric: '' },
      { chord: 'G', lyric: 'Svanut će' },
    ]] },
  ]);
});

test('uses catalog metadata when ChordPro omits its header', () => {
  const body = '[Dm]Stih';
  const defaults = { title: 'Demo', artist: 'Demo izvođač', key: 'Dm' };

  assert.throws(() => parseChordPro(body), /must specify title, artist and key/);
  assert.deepEqual(parseChordPro(body, defaults), {
    ...defaults,
    sections: [{ kind: 'verse', lines: [[{ chord: 'Dm', lyric: 'Stih' }]] }],
  });
  assert.equal(parseChordPro('{key: Am}\n' + body, defaults).key, 'Am');
});

test('previews editor text before metadata is present and accepts case-insensitive directives', () => {
  const { sections } = parseChordProDocument('{START_OF_CHORUS}\r\n[D/F#]Svanut će\r\n{END_OF_CHORUS}');
  assert.deepEqual(sections, [{ kind: 'chorus', lines: [[{ chord: 'D/F#', lyric: 'Svanut će' }]] }]);
  assert.equal(isChordProChord('D/F#'), true);
  assert.equal(isChordProChord('H♭m7'), true);
  assert.equal(isChordProChord('F#m7(b5)'), true);
  assert.equal(isChordProChord('[Am]'), false);
  assert.equal(isChordProChord('D / F#'), false);
});

test('transposes both directions, retaining quality and slash bass', () => {
  assert.equal(transposeChord('Am', 2), 'Bm');
  assert.equal(transposeChord('C', -1), 'B');
  assert.equal(transposeChord('A♭maj7/C', 2, true), 'B♭maj7/D');
  assert.equal(transposeChord('F#sus4/C#', -2), 'Esus4/B');
});

test('keeps original spelling at zero or a whole octave', () => {
  assert.equal(transposeChord('Bbm/F', 0), 'Bbm/F');
  assert.equal(transposeChord('Bbm/F', -12), 'Bbm/F');
  assert.equal(transposeChord('Gitara', 2), 'Gitara');
});
