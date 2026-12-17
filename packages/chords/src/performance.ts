import type { scanSheet } from './index';

type Sheet = ReturnType<typeof scanSheet>;
export const pulses = { '2/4': 2, '3/4': 3, '4/4': 4, '6/8': 2 };
export type Meter = keyof typeof pulses;
export type Part = { lines: number; bars: number; hold: number };
export type Timing = { duration: number; bpm: number; meter: Meter | ''; parts: Part[] };
export type Field = 'duration' | 'bpm' | 'meter' | 'bars' | 'hold_bars';
const limits = { duration: 86400, bpm: 300, bars: 1024, hold_bars: 1024 };

export function readTiming(sheet: Sheet) {
  const empty = (): Timing => ({
    duration: 0, bpm: 0, meter: '',
    parts: sheet.sections.map(section => ({ lines: section.lines.length, bars: 0, hold: 0 })),
  });
  const timing = empty();
  const seen = new Set<string>();
  const errors: number[] = [];
  for (const { name, row, section, value, beforeLines } of sheet.directives) {
    const field = name.slice(3) as Field;
    if (field !== 'meter' && !Object.hasOwn(limits, field)) continue;
    const local = field === 'bars' || field === 'hold_bars';
    const id = name + section;
    const part = timing.parts[section];
    const min = field === 'bpm' ? 20 : field === 'hold_bars' ? 0 : 1;
    if (!beforeLines || seen.has(id) || (local ? !part?.lines || !sheet.spans[section].explicit : section !== -1)
      || (field === 'meter' ? !Object.hasOwn(pulses, value)
        : !/^[0-9]+$/.test(value) || +value < min || +value > limits[field])) {
      errors.push(row + 1);
      continue;
    }
    seen.add(id);
    if (field === 'meter') timing.meter = value as Meter;
    else if (field === 'bars') part.bars = +value;
    else if (field === 'hold_bars') part.hold = +value;
    else timing[field] = +value;
  }
  return { timing: errors.length ? empty() : timing, errors };
}

// Apply a single source edit. Work from the bottom up for multi-section edits.
export function editTiming(sheet: Sheet, field: Field | 'duplicate', value: string, section = -1) {
  const rows = sheet.rows.slice();
  const span = sheet.spans[section];
  if (field === 'duplicate') {
    const copy = rows.slice(span.start, span.end);
    if (!span.explicit) copy.unshift('{start_of_verse}');
    if (!span.closed) copy.push(`{end_of_${sheet.sections[section].kind}}`);
    rows.splice(span.end, 0, ...copy);
  } else {
    const name = 'dc_' + field;
    const existing = sheet.directives.find(d => d.name === name && d.section === section);
    const replacement = value ? [`{${name}: ${value}}`] : [];
    if (existing) rows.splice(existing.row, 1, ...replacement);
    else if (value && span && !span.explicit) {
      if (!span.closed) rows.splice(span.end, 0, '{end_of_verse}');
      rows.splice(span.start, 0, '{start_of_verse}', ...replacement);
    } else if (value) rows.splice(span ? span.start + 1 : 0, 0, ...replacement);
  }
  return rows.join(sheet.newline);
}

export function timeText(seconds: number) {
  const whole = Math.round(seconds);
  return Math.floor(whole / 60) + ':' + String(whole % 60).padStart(2, '0');
}

export function parseTime(value: string) {
  const match = /^(\d{1,4}):([0-5]\d)$/.exec(value);
  const seconds = match ? +match[1] * 60 + +match[2] : /^\d+$/.test(value) ? +value : 0;
  return seconds <= limits.duration ? seconds : 0;
}

export function barSeconds({ meter, bpm }: Timing) {
  return meter && bpm >= 20 && bpm <= 300 ? 60 * pulses[meter] / bpm : 0;
}

export function estimateBars(t: Timing) {
  const missing = t.parts.flatMap(({ bars, lines }, index) => !bars && lines ? [{ index, lines }] : []);
  const available = Math.round(t.duration / barSeconds(t)) - totalBars(t) - missing.length;
  if (!missing.length || available < 0 || !Number.isFinite(available)) return;
  const lines = missing.reduce((sum, part) => sum + part.lines, 0);
  const result = t.parts.map(part => part.bars);
  let left = available;
  const fractions = missing.map(part => {
    const share = available * part.lines / lines;
    left -= Math.floor(share);
    result[part.index] = 1 + Math.floor(share);
    return { index: part.index, remainder: share % 1 };
  });
  fractions.sort((a, b) => b.remainder - a.remainder).slice(0, left).forEach(({ index }) => result[index]++);
  return result.every(n => n <= limits.bars) ? result : undefined;
}

function totalBars(t: Timing) {
  return t.parts.reduce((sum, p) => p.lines ? sum + p.bars + p.hold : sum, 0);
}

export type Cue = { section: number; line: number; start: number; end: number; hold: boolean };
export type Timeline = { cues: Cue[]; duration: number; mapped: boolean };
export function buildTimeline(t: Timing, mode: 'timed' | 'musical', intro = 0, outro = 0): Timeline | undefined {
  const lines = t.parts.reduce((sum, part) => sum + part.lines, 0);
  const mapped = t.parts.every(p => !p.lines || p.bars > 0);
  if (!lines || (mode === 'musical' && !mapped)) return;
  if (mapped) intro = outro = 0;
  const unit = mode === 'musical' ? barSeconds(t) : (t.duration - intro - outro) / (mapped ? totalBars(t) : lines);
  if (!(unit > 0) || !Number.isFinite(unit) || intro < 0 || outro < 0) return;
  const cues: Cue[] = [];
  let cursor = 0;
  function append(section: number, line: number, length: number, hold: boolean) {
    if (length > 0) cues.push({ section, line, start: cursor, end: cursor += length, hold });
  }
  t.parts.forEach(({ lines, bars, hold }, section) => {
    if (!lines) return;
    append(section, 0, mapped ? hold * unit : cues.length ? 0 : intro, true);
    for (let line = 0; line < lines; line++) append(section, line, mapped ? bars * unit / lines : unit, false);
  });
  const last = cues[cues.length - 1];
  append(last.section, last.line, outro, true);
  return { cues, duration: cursor, mapped };
}

export function cueAt(cues: Cue[], time: number) {
  let low = 0, high = cues.length - 1;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (time < cues[mid].end) high = mid;
    else low = mid + 1;
  }
  return low;
}

export function tapTempo(taps: number[], now: number) {
  if (now - taps[taps.length - 1] > 3000) taps.length = 0;
  taps.push(now);
  if (taps.length > 5) taps.shift();
  const gaps = taps.slice(1).map((tap, i) => tap - taps[i]).filter(n => n >= 200 && n <= 3000).sort((a, b) => a - b);
  const mid = Math.floor(gaps.length / 2);
  if (gaps.length >= 2) return Math.round(60000 / ((gaps[mid] + gaps[gaps.length - 1 - mid]) / 2));
}

// Positions are in score seconds. Count-in occupies negative time at real-time speed.
export class PerformanceClock {
  private anchor = 0;
  private since: number | undefined;
  rate = 1;
  get running() { return this.since !== undefined; }

  position(now: number) {
    if (this.since === undefined) return this.anchor;
    const elapsed = (now - this.since) / 1000;
    if (this.anchor < 0) return Math.min(0, this.anchor + elapsed) + Math.max(0, this.anchor + elapsed) * this.rate;
    return this.anchor + elapsed * this.rate;
  }

  seek(now: number, position: number, running = this.running) {
    this.anchor = position;
    this.since = running ? now : undefined;
  }

  changeRate(now: number, rate: number) {
    this.seek(now, this.position(now));
    this.rate = rate;
  }
}
