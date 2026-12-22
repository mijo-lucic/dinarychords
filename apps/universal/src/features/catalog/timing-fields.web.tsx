import { scanSheet, type ChordSection } from '@dinaric-chords/chords';
import {
  buildTimeline, editTiming, estimateBars, parseTime, pulses, readTiming, tapTempo, timeText,
  type Field, type Timing,
} from '@dinaric-chords/chords/performance';
import { useEffect, useMemo, useRef, useState } from 'react';

import { usePerformanceCopy } from './performance-copy';

export const button = 'inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-lg border border-edge bg-panel px-3 text-label font-semibold text-ink hover:border-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-45';
export const primary = button + ' !border-transparent !bg-accent !text-on-accent enabled:hover:!bg-accent-hover';
export const field = 'h-11 w-full rounded-lg border border-edge bg-canvas px-2 text-field tabular-nums text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent';

export function NumberField({ label, value, onChange, min = 1, max = 1024, duration = false }: {
  label: string; value: number; onChange: (n: number) => void; min?: number; max?: number; duration?: boolean;
}) {
  const { t } = usePerformanceCopy();
  const [draft, setDraft] = useState<string>();
  const raw = draft ?? (value ? duration ? timeText(value) : String(value) : '');
  const n = duration ? parseTime(raw) : Number(raw);
  const invalid = !!raw && (n < min || n > max || !Number.isInteger(n));
  return <label className="flex min-w-20 flex-1 flex-col gap-1 text-label text-muted">
    {label}
    <input className={field} placeholder={duration ? '3:20' : '—'} inputMode={duration ? 'text' : 'numeric'}
      value={raw} aria-invalid={invalid} onBlur={() => setDraft(undefined)}
      onChange={e => {
        const text = e.target.value;
        if (!(duration ? /^[\d:]{0,7}$/ : /^\d{0,5}$/).test(text)) return;
        setDraft(text);
        const next = duration ? parseTime(text) : Number(text);
        if (!text || (next >= min && next <= max)) onChange(next);
      }} />
    {invalid && <span role="alert" className="text-caption text-accent">{t('range')} {min}–{max}{duration && ' s'}</span>}
  </label>;
}

export function TapButton({ onTempo }: { onTempo: (bpm: number) => void }) {
  const { t } = usePerformanceCopy();
  const taps = useRef<number[]>([]);
  return <button type="button" className={button} onClick={() => {
    const bpm = tapTempo(taps.current, performance.now());
    if (bpm) onTempo(bpm);
  }}>{t('tap')}</button>;
}

function DurationTools({ onChange }: { onChange: (seconds: number) => void }) {
  const { t } = usePerformanceCopy();
  const file = useRef<HTMLInputElement>(null);
  const [recording, setRecording] = useState<File>();
  const [suggestion, setSuggestion] = useState<number>();
  const [start, setStart] = useState<number>();
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (start === undefined) return;
    const timer = setInterval(() => setElapsed((performance.now() - start) / 1000), 250);
    return () => clearInterval(timer);
  }, [start]);
  useEffect(() => {
    if (!recording) return;
    const media = document.createElement('video');
    const url = URL.createObjectURL(recording);
    media.preload = 'metadata';
    media.onloadedmetadata = () => {
      const duration = Math.round(media.duration);
      setSuggestion(duration > 0 && duration <= 86400 ? duration : -1);
      setRecording(undefined);
    };
    media.onerror = () => { setSuggestion(-1); setRecording(undefined); };
    media.src = url;
    return () => {
      media.onerror = media.onloadedmetadata = null;
      media.removeAttribute('src');
      URL.revokeObjectURL(url);
    };
  }, [recording]);
  return <>
    <button type="button" className={button} onClick={() => {
      if (start === undefined) { setElapsed(0); setStart(performance.now()); }
      else {
        onChange(Math.min(86400, Math.max(1, Math.round((performance.now() - start) / 1000))));
        setStart(undefined);
      }
    }}>{start === undefined ? t('timer') : t('stop') + ' ' + timeText(elapsed)}</button>
    <input type="file" hidden ref={file} accept="audio/*,video/*" onChange={event => {
      setSuggestion(undefined);
      setRecording(event.target.files?.[0]);
      event.target.value = '';
    }} />
    <button type="button" className={button} onClick={() => file.current?.click()}>{t('file')}</button>
    {suggestion === -1 ? <span role="alert">{t('mediaError')}</span> : suggestion !== undefined &&
      <div className="flex w-full flex-wrap items-end gap-2">
        <NumberField label={t('duration')} duration max={86400} value={suggestion} onChange={setSuggestion} />
        <button type="button" className={button} disabled={!suggestion} onClick={() => { onChange(suggestion); setSuggestion(undefined); }}>{t('apply')}</button>
        <button type="button" className={button} onClick={() => setSuggestion(undefined)}>{t('remove')}</button>
      </div>}
  </>;
}

type Changes = (field: Field | 'duplicate', value: string, index?: number) => void;
export function TimingFields({ timing, sections, change, applyBars, spans, music = true }: {
  timing: Timing; sections: ChordSection[]; change: Changes; applyBars: (values: number[]) => void;
  spans?: ReturnType<typeof scanSheet>['spans']; music?: boolean;
}) {
  const { t, sectionName } = usePerformanceCopy();
  const timed = buildTimeline(timing, 'timed');
  const musical = buildTimeline(timing, 'musical');
  const estimate = estimateBars(timing);
  const [preview, setPreview] = useState(false);
  const timeline = musical ?? timed;
  const starts = new Map(timeline?.cues.filter(c => !c.hold && !c.line).map(c => [c.section, timeText(c.start)]));
  return <div className="flex flex-col gap-3 text-body text-ink">
    <div className="flex flex-wrap items-end gap-2">
      <NumberField label={t('duration')} duration value={timing.duration} max={86400}
        onChange={n => change('duration', String(n || ''))} />
      <DurationTools onChange={n => change('duration', String(n))} />
    </div>
    {music && <>
      <div className="flex flex-wrap items-end gap-2">
        <NumberField label={timing.meter === '6/8' ? 'BPM (♩.)' : 'BPM (♩)'} min={20} max={300}
          value={timing.bpm} onChange={n => change('bpm', String(n || ''))} />
        <label className="flex flex-1 flex-col gap-1 text-label text-muted">{t('meter')}
          <select value={timing.meter} onChange={e => change('meter', e.target.value)} className={field}>
            <option value="">—</option>
            {Object.keys(pulses).map(m => <option key={m}>{m}</option>)}
          </select>
        </label>
        <TapButton onTempo={bpm => change('bpm', String(bpm))} />
      </div>
      {estimate && <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={button} aria-expanded={preview} onClick={() => setPreview(!preview)}>{t('estimate')}</button>
        {preview && <>
          <span className="text-label">{t('bars')} · {estimate.filter(Boolean).join(' / ')}</span>
          <button type="button" className={primary} onClick={() => { applyBars(estimate); setPreview(false); }}>{t('apply')}</button>
        </>}
      </div>}
    </>}
    {timing.parts.some(p => p.lines) && <details open={music && !timed?.mapped && !musical}>
      <summary className="cursor-pointer py-2 text-label font-semibold text-accent">{t('parts')}
        {timed && ' · ' + t('timed') + ' ' + timeText(timed.duration)}
        {musical && ' · ' + t('musical') + ' ' + timeText(musical.duration)}
      </summary>
      {timing.parts.map((part, i) => part.lines > 0 && <div key={i} className="flex flex-wrap items-end gap-2 border-t border-edge py-2">
        <div className="min-w-24 flex-1 text-label font-semibold">
          {sectionName(sections[i].kind, i)}
          <div className="text-caption tabular-nums text-muted">{starts.get(i)}</div>
        </div>
        <NumberField label={t('bars')} value={part.bars} onChange={n => change('bars', String(n || ''), i)} />
        <NumberField label={t('hold')} min={0} value={part.hold} onChange={n => change('hold_bars', String(n || ''), i)} />
        {spans && <button type="button" className={button} onClick={() => change('duplicate', '', i)}>{t('duplicate')}</button>}
        {spans && !spans[i].explicit && <p className="w-full text-caption text-muted">{t('implicit')}</p>}
      </div>)}
    </details>}
  </div>;
}

export function TimingEditor({ source, disabled, update }: { source: string; disabled: boolean; update: (next: string) => void }) {
  const { t } = usePerformanceCopy();
  const sheet = useMemo(() => scanSheet(source), [source]);
  const { timing, errors } = readTiming(sheet);
  return <details className="rounded-xl border border-edge bg-panel px-4 text-ink">
    <summary className="cursor-pointer py-3 text-label font-semibold">{t('timing')}
      {timing.duration > 0 && ' · ' + timeText(timing.duration)}
      {timing.bpm > 0 && ' · ' + timing.bpm + ' BPM'}
      {timing.meter && ' · ' + timing.meter}
      {errors.length > 0 && ' · ' + t('invalid') + ' ' + errors.join(', ')}
    </summary>
    <fieldset className="min-w-0 pb-4" disabled={disabled || !!errors.length}>
      <TimingFields timing={timing} sections={sheet.sections} spans={sheet.spans}
        change={(name, value, index) => update(editTiming(sheet, name, value, index))}
        applyBars={values => {
          const rows = sheet.rows.slice();
          for (let i = values.length - 1; i >= 0; i--) {
            if (!values[i] || timing.parts[i].bars) continue;
            const span = sheet.spans[i];
            if (!span.explicit && !span.closed) rows.splice(span.end, 0, '{end_of_verse}');
            rows.splice(span.start + Number(span.explicit), 0, ...span.explicit ? [] : ['{start_of_verse}'], `{dc_bars: ${values[i]}}`);
          }
          update(rows.join(sheet.newline));
        }} />
    </fieldset>
  </details>;
}

export function TimingSummary({ source }: { source: string }) {
  const { t } = usePerformanceCopy();
  const { timing, errors } = readTiming(scanSheet(source));
  const values = [timing.duration && timeText(timing.duration), timing.bpm && timing.bpm + ' BPM', timing.meter,
    timing.parts.some(p => p.bars || p.hold) && t('bars') + ' · ' + timing.parts.map(p => (p.hold ? '(' + p.hold + ') ' : '') + (p.bars || '—')).join(' / ')];
  return errors.length ? <p role="alert">{t('invalid')} {errors.join(', ')}</p> : values.some(Boolean)
    ? <p className="text-label text-ink">{values.filter(Boolean).join(' · ')}</p> : null;
}
