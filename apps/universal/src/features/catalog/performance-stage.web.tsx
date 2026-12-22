import { cueAt, PerformanceClock, timeText, type Timeline } from '@dinaric-chords/chords/performance';
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { ChordSheet } from './chord-sheet';
import type { Score } from './performance.web';
import { usePerformanceCopy } from './performance-copy';
import { button, primary, TapButton } from './timing-fields.web';

const Sheet = memo(ChordSheet);
type Props = Score & {
  timeline?: Timeline; countIn: number; beats: number; bpm: number; awake: boolean;
  exit: () => void; settings: () => void; rehearsal: (duration: number) => void;
};

function useScreenLock(enabled: boolean) {
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let lock: WakeLockSentinel | undefined;
    let active = true;
    async function request() {
      if (document.hidden || lock && !lock.released) return;
      try {
        lock = await navigator.wakeLock.request('screen');
        if (!active) { void lock.release(); return; }
        setUnavailable(false);
        lock.addEventListener('release', () => { if (active) setUnavailable(true); });
      } catch { if (active) setUnavailable(true); }
    }
    void request();
    document.addEventListener('visibilitychange', request);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', request);
      void lock?.release();
    };
  }, [enabled]);
  return unavailable;
}

export function PerformanceStage({ timeline: initial, sections, songKey, semitones, title, countIn, beats,
  bpm, awake, exit, settings, rehearsal }: Props) {
  const { t, sectionName } = usePerformanceCopy();
  const noLock = useScreenLock(awake);
  // Freeze the selected score for the performance. Live tempo changes only affect the clock.
  const [timeline] = useState(initial);
  const [clock] = useState(() => new PerformanceClock());
  const viewport = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const offsets = useRef<number[]>([]);
  const manual = useRef(false);
  const [position, setPosition] = useState(0);
  const [running, setRunning] = useState(!!timeline);
  const [rate, setRate] = useState(1);
  const [manualPart, setManualPart] = useState(0);
  const [watch, setWatch] = useState<number>();
  const [elapsed, setElapsed] = useState(0);
  const finished = !!timeline && position >= timeline.duration;
  const parts = useMemo(() => sections.flatMap((s, i) => s.lines.length ? [i] : []), [sections]);
  const part = timeline ? timeline.cues[cueAt(timeline.cues, position)].section : parts[manualPart];
  const current = parts.indexOf(part);
  const pulse = position < 0 ? Math.ceil(-position * beats / countIn) : 0;
  const name = (i: number) => sectionName(sections[i].kind, i);

  const paint = useCallback((time: number) => {
    if (!timeline || !viewport.current || manual.current || !offsets.current.length) return;
    const { cues } = timeline;
    const i = cueAt(cues, time);
    const cue = cues[i];
    const start = offsets.current[i];
    const next = offsets.current[i + 1] ?? viewport.current.scrollHeight;
    const fraction = cue.hold ? 0 : Math.max(0, Math.min(1, (time - cue.start) / (cue.end - cue.start)));
    const target = start + (next - start) * fraction - viewport.current.clientHeight / 3;
    viewport.current.scrollTop = Math.max(0, target);
  }, [timeline]);

  const seek = useCallback((time: number, play: boolean) => {
    manual.current = false;
    clock.seek(performance.now(), time, play);
    setPosition(time);
    setRunning(play);
    paint(time);
  }, [clock, paint]);

  useLayoutEffect(() => {
    const view = viewport.current!;
    const sheet = content.current!;
    view.focus();
    if (timeline) seek(-countIn, true);
    function measure() {
      if (!timeline) return;
      const origin = view.getBoundingClientRect().top - view.scrollTop;
      offsets.current = timeline.cues.map(({ section, line }, i) => {
        if (i === timeline.cues.length - 1 && timeline.cues[i].hold) return view.scrollHeight;
        return (document.getElementById(`score-${section}-${line}`)?.getBoundingClientRect().top ?? origin) - origin;
      });
      paint(clock.position(performance.now()));
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(view);
    observer.observe(sheet);
    return () => observer.disconnect();
  }, [clock, countIn, paint, seek, timeline]);

  useEffect(() => {
    if (!timeline || !running) return;
    let id: number;
    let last = -Infinity;
    function frame() {
      if (!timeline || !clock.running) return;
      const now = performance.now();
      const time = clock.position(now);
      if (time >= timeline.duration) { seek(timeline.duration, false); return; }
      paint(time);
      if (time < 0 || now - last >= 100) { setPosition(time); last = now; }
      id = requestAnimationFrame(frame);
    }
    frame();
    return () => cancelAnimationFrame(id);
  }, [clock, timeline, running, paint, seek]);

  useEffect(() => {
    if (watch === undefined) return;
    const id = setInterval(() => setElapsed((performance.now() - watch) / 1000), 250);
    return () => clearInterval(id);
  }, [watch]);

  const pause = useCallback(() => {
    if (clock.running) seek(clock.position(performance.now()), false);
  }, [clock, seek]);

  useEffect(() => {
    const visibility = () => { if (document.hidden) pause(); };
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', pause);
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', pause);
    };
  }, [pause]);

  function takeControl() {
    pause();
    manual.current = true;
  }

  function onScroll() {
    if (timeline && !manual.current) return;
    const view = viewport.current!;
    const target = view.scrollTop + view.clientHeight / 3;
    if (!timeline) {
      const top = view.getBoundingClientRect().top + view.clientHeight / 3;
      const next = parts.findIndex(i => document.getElementById(`score-${i}-0`)!.getBoundingClientRect().top > top);
      setManualPart(next === -1 ? parts.length - 1 : Math.max(0, next - 1));
      return;
    }
    let nearest = 0;
    offsets.current.forEach((y, i, all) => {
      if (Math.abs(y - target) < Math.abs(all[nearest] - target)) nearest = i;
    });
    const time = view.scrollTop === 0 ? 0 : timeline.cues[nearest].start;
    clock.seek(performance.now(), time, false);
    setPosition(time);
  }

  function jump(delta: number) {
    const index = Math.max(0, Math.min(parts.length - 1, current + delta));
    if (timeline) {
      const cue = timeline.cues.find(c => c.section === parts[index])!;
      seek(cue.start, clock.running);
    } else {
      document.getElementById(`score-${parts[index]}-0`)?.scrollIntoView({ block: 'start' });
      setManualPart(index);
    }
  }

  function toggle() {
    if (!timeline) return;
    if (clock.running) pause();
    else seek(finished ? -countIn : position, true);
  }

  function speed(value: number) {
    const nextRate = Math.max(0.05, value);
    clock.changeRate(performance.now(), nextRate);
    setRate(nextRate);
  }

  return <div className="flex h-full flex-col" onKeyDown={event => {
    if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
    const target = event.target as HTMLElement;
    if (target.closest('input,select,textarea,[contenteditable=true]')) return;
    if (event.key === 'PageUp' || event.key === 'PageDown') {
      event.preventDefault();
      if (!event.repeat) jump(event.key === 'PageUp' ? -1 : 1);
    } else if (event.code === 'Space' && timeline && !target.closest('button')) {
      event.preventDefault();
      if (!event.repeat) toggle();
    } else if (['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) takeControl();
  }}>
    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-panel px-3 py-2">
      <div className="min-w-0 flex-1">
        <h2 className="truncate text-section-title font-semibold">{songKey} · {title}</h2>
        <p className="truncate text-caption text-muted">{name(part)}{current + 1 < parts.length && ' → ' + name(parts[current + 1])}</p>
      </div>
      {noLock && <span className="text-caption text-muted">{t('noLock')}</span>}
      {timeline && <strong className="text-label tabular-nums text-accent">{finished ? t('finished')
        : timeText(Math.max(0, timeline.duration - Math.max(0, position)) / rate)}</strong>}
      <button type="button" className={button} onClick={settings}>{t('settings')}</button>
      <button type="button" className={button} onClick={exit}>{t('exit')}</button>
    </header>
    {timeline && <div className="h-1 bg-edge"><div className="h-full bg-accent"
      style={{ width: Math.max(0, position / timeline.duration * 100) + '%' }} /></div>}
    <div ref={viewport} tabIndex={0} role="region" aria-label={title}
      className="min-h-0 flex-1 overflow-auto overscroll-contain focus-visible:outline-accent"
      onWheel={takeControl} onTouchMove={takeControl} onPointerDown={event => {
        if (event.pointerType === 'mouse') takeControl();
      }} onScroll={onScroll}>
      <div ref={content} className="mx-auto max-w-3xl px-4 py-5">
        <Sheet sections={sections} semitones={semitones} performing />
      </div>
    </div>
    {pulse > 0 && <div key={pulse} className="pointer-events-none absolute inset-0 flex items-center justify-center">
      <div className="flex h-24 w-24 items-center justify-center rounded-full bg-accent text-on-accent" style={{ fontSize: 48 }}>{pulse}</div>
    </div>}
    <footer className="flex flex-wrap items-center justify-center gap-1.5 border-t border-line bg-panel p-2">
      <button type="button" className={button} disabled={!current} aria-label={t('previous')} onClick={() => jump(-1)}>◀</button>
      {timeline ? <>
        <button type="button" className={primary} onClick={toggle}>{running ? t('pause') : finished ? t('start') : t('resume')}</button>
        <button type="button" className={button} onClick={() => { seek(0, false); viewport.current!.scrollTop = 0; }}>{t('stop')}</button>
      </> : <button type="button" className={primary} onClick={() => {
        if (watch === undefined) setWatch(performance.now());
        else rehearsal(Math.min(86400, Math.max(1, Math.round((performance.now() - watch) / 1000))));
      }}>{watch === undefined ? t('timer') : t('stop') + ' ' + timeText(elapsed)}</button>}
      <button type="button" className={button} disabled={current === parts.length - 1} aria-label={t('next')} onClick={() => jump(1)}>▶</button>
      {timeline && <div className="flex items-center gap-1">
        <button type="button" className={button} disabled={rate <= 0.25} aria-label={t('slower')} onClick={() => speed(rate - 0.05)}>−</button>
        <button type="button" className={button} aria-label={t('reset')} onClick={() => speed(1)}>
          {bpm ? Math.round(bpm * rate) + ' BPM' : Math.round(rate * 100) + '%'}
        </button>
        <button type="button" className={button} disabled={rate >= 3} aria-label={t('faster')} onClick={() => speed(rate + 0.05)}>+</button>
        {bpm > 0 && <TapButton onTempo={next => speed(next / bpm)} />}
      </div>}
    </footer>
  </div>;
}
