import { scanSheet, type ChordSection } from '@dinaric-chords/chords';
import { barSeconds, buildTimeline, pulses, readTiming, timeText, type Meter, type Timing } from '@dinaric-chords/chords/performance';
import Play from 'lucide-react-native/icons/play';
import { useEffect, useRef, useState } from 'react';

import { usePerformanceCopy } from './performance-copy';
import { PerformanceStage } from './performance-stage.web';
import { button, field, NumberField, primary, TimingFields } from './timing-fields.web';

type Mode = 'manual' | 'timed' | 'musical';
export type Score = { sections: ChordSection[]; title: string; songKey: string; semitones: number };

export function Performance({ source, ...score }: Score & { source: string }) {
  const { t } = usePerformanceCopy();
  const dialog = useRef<HTMLDialogElement>(null);
  const [timing, setTiming] = useState(() => readTiming(scanSheet(source)).timing);
  const [mode, setMode] = useState<Mode>(() => buildTimeline(timing, 'musical') ? 'musical' : 'timed');
  const [intro, setIntro] = useState(0);
  const [outro, setOutro] = useState(0);
  const [count, setCount] = useState('3');
  const [awake, setAwake] = useState(true);
  const [stage, setStage] = useState(false);
  const [open, setOpen] = useState(false);
  const mapped = timing.parts.every(p => !p.lines || p.bars > 0);
  const bar = barSeconds(timing);
  const timed = buildTimeline(timing, 'timed', intro, outro);
  const musical = buildTimeline(timing, 'musical');
  const timeline = mode === 'musical' ? musical : mode === 'timed' ? timed : undefined;
  const countIn = count === 'bar' ? bar : Number(count);
  const beats = count === 'bar' && timing.meter ? pulses[timing.meter] : countIn;

  useEffect(() => {
    if (!open) return;
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, [open]);

  function close() {
    setStage(false);
    setOpen(false);
  }

  function update(change: Partial<Timing>) {
    setTiming(current => ({ ...current, ...change }));
  }

  return <>
    <button type="button" className={primary + ' w-full'} onClick={() => setOpen(true)}>
      <Play aria-hidden size={16} color="currentColor" /> {t('perform')}
    </button>
    {open && <dialog ref={dialog} aria-label={t('perform')} onCancel={e => { e.preventDefault(); close(); }}
      className="fixed inset-0 m-0 max-h-none max-w-none overflow-hidden border-0 bg-canvas p-0 text-ink"
      style={{ width: '100%', height: '100dvh' }}>
      {stage ? <PerformanceStage {...score} timeline={timeline} countIn={countIn} beats={beats}
        bpm={mode === 'musical' ? timing.bpm : 0} awake={awake} exit={close} settings={() => setStage(false)}
        rehearsal={seconds => { update({ duration: seconds }); setMode('timed'); setStage(false); }} />
        : <div className="flex h-full flex-col">
          <div className="flex-1 overflow-auto overscroll-contain">
            <div className="mx-auto flex max-w-2xl flex-col gap-4 p-4 sm:p-6">
              <header className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-label font-semibold text-accent">{t('perform')} · {score.songKey}</p>
                  <h2 className="text-section-title font-bold">{score.title}</h2>
                </div>
                <button type="button" className={button} onClick={close}>{t('exit')}</button>
              </header>
              <div className="grid grid-cols-3 gap-1" role="group" aria-label={t('perform')}>
                {(['manual', 'timed', 'musical'] as const).map(key => <button type="button" key={key}
                  aria-pressed={mode === key} className={(mode === key ? primary : button) + ' flex-col !gap-0 !px-1 py-2'}
                  onClick={() => setMode(key)}>
                  {t(key)}
                  {key !== 'manual' && <span className="text-caption tabular-nums">{key === 'timed'
                    ? timed ? timeText(timed.duration) : '—' : musical ? timeText(musical.duration) : '—'}</span>}
                </button>)}
              </div>
              {mode !== 'manual' && <div className="flex flex-col gap-4 rounded-2xl border border-line bg-panel p-4">
                <TimingFields timing={timing} sections={score.sections} music={mode === 'musical'}
                  change={(name, value, index) => {
                    if (index !== undefined) update({ parts: timing.parts.map((p, i) => i !== index ? p
                      : { ...p, [name === 'bars' ? 'bars' : 'hold']: +value }) });
                    else if (name === 'meter') update({ meter: value as Meter | '' });
                    else update({ [name]: +value });
                  }}
                  applyBars={values => update({ parts: timing.parts.map((p, i) => ({ ...p, bars: values[i] })) })} />
                {mode === 'timed' && !mapped && <div className="flex gap-3">
                  <NumberField label={t('intro')} min={0} max={86400} value={intro} onChange={setIntro} />
                  <NumberField label={t('outro')} min={0} max={86400} value={outro} onChange={setOutro} />
                </div>}
                <label className="flex items-center justify-between gap-3 text-label text-muted">{t('count')}
                  <select value={count === 'bar' && !bar ? '0' : count} className={field + ' !w-auto'} onChange={e => setCount(e.target.value)}>
                    <option value="0">{t('off')}</option><option value="3">3 s</option><option value="5">5 s</option>
                    {bar > 0 && <option value="bar">{t('bar')}</option>}
                  </select>
                </label>
              </div>}
              <label className="flex min-h-11 items-center gap-2 text-label">
                <input type="checkbox" checked={awake} onChange={e => setAwake(e.target.checked)} />{t('awake')}
              </label>
              <p className="text-caption text-muted">{t('keys')}</p>
            </div>
          </div>
          <footer className="border-t border-line bg-panel px-4 py-3">
            <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
              <span role="status" className="text-label text-muted">
                {mode === 'manual' ? t('manual') : timeline ? (timeline.mapped ? t(mode) : t('estimated')) + ' · ' + timeText(timeline.duration)
                  : mode === 'musical' ? t('needMap') : timing.duration ? t('invalidTime') : t('needTime')}
              </span>
              <button type="button" className={primary} disabled={mode !== 'manual' && !timeline}
                onClick={() => setStage(true)}>{t('start')}</button>
            </div>
          </footer>
        </div>}
    </dialog>}
  </>;
}
