export type ChordSegment = {
  chord?: string;
  lyric: string;
};

export type ChordLine = ChordSegment[];

export type ChordSection = {
  kind: 'verse' | 'chorus';
  lines: ChordLine[];
};

function parseLine(line: string): ChordLine {
  const segments: ChordLine = [];
  let chord: string | undefined;
  let lyricStart = 0;

  for (const match of line.matchAll(/\[([^\[\]]+)\]/g)) {
    const lyric = line.slice(lyricStart, match.index);
    if (chord || lyric) segments.push({ chord, lyric });
    chord = match[1];
    lyricStart = match.index + match[0].length;
  }

  segments.push({ chord, lyric: line.slice(lyricStart) });
  return segments;
}

export function parseChordProDocument(source: string) {
  const metadata = new Map<string, string>();
  const sections: ChordSection[] = [];
  let section: ChordSection | undefined;

  for (const rawLine of source.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const directive = /^\{([a-z_]+)(?::\s*(.*))?\}$/i.exec(line);
    if (directive) {
      const [, directiveName, value] = directive;
      const name = directiveName.toLowerCase();
      if (name === 'start_of_verse' || name === 'start_of_chorus') {
        section = { kind: name === 'start_of_verse' ? 'verse' : 'chorus', lines: [] };
        sections.push(section);
      } else if (name === 'end_of_verse' || name === 'end_of_chorus') {
        section = undefined;
      } else if (value !== undefined) {
        metadata.set(name, value.trim());
      }
      continue;
    }

    if (!section) {
      section = { kind: 'verse', lines: [] };
      sections.push(section);
    }
    section.lines.push(parseLine(rawLine.trimEnd()));
  }

  return { metadata, sections };
}

export function parseChordPro(source: string, defaults?: { title: string; artist: string; key: string }) {
  const { metadata, sections } = parseChordProDocument(source);
  const title = metadata.get('title') || defaults?.title;
  const artist = metadata.get('artist') || defaults?.artist;
  const key = metadata.get('key') || defaults?.key;
  if (!title || !artist || !key) {
    throw new Error('ChordPro arrangement must specify title, artist and key.');
  }

  return { title, artist, key, sections };
}

// Keep the editor's insertion syntax in step with the server's ChordPro submission validator.
export function isChordProChord(chord: string): boolean {
  return /^[A-GH][#b♯♭]?[a-zA-Z0-9()+#b♯♭°øΔ-]*(?:\/[A-GH][#b♯♭]?)?$/.test(chord);
}

const naturalNotes: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const sharpNotes = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const flatNotes = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
const chordPattern = /^([A-G][#b♯♭]?)((?:maj|min|dim|aug|sus|add|m|M|\d|[()+#b♯♭°øΔ-])*)(?:\/([A-G][#b♯♭]?))?$/;

function transposeNote(note: string, semitones: number, spelling: string[]): string {
  const accidental = note[1];
  const adjustment = accidental === '#' || accidental === '♯' ? 1 : 0;
  const flatAdjustment = accidental === 'b' || accidental === '♭' ? -1 : 0;
  const pitch = naturalNotes[note[0]] + adjustment + flatAdjustment + semitones;
  return spelling[((pitch % 12) + 12) % 12];
}

export function transposeChord(chord: string, semitones: number, preferFlats = false): string {
  if (!Number.isInteger(semitones) || semitones % 12 === 0) return chord;

  const match = chordPattern.exec(chord);
  if (!match) return chord;

  const [, root, quality, bass] = match;
  const spelling = preferFlats ? flatNotes : sharpNotes;
  const newRoot = transposeNote(root, semitones, spelling);
  const newBass = bass ? `/${transposeNote(bass, semitones, spelling)}` : '';
  return `${newRoot}${quality}${newBass}`;
}
