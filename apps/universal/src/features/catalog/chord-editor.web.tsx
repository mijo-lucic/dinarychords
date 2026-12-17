import { isChordProChord } from '@dinaric-chords/chords';
import { useDeferredValue, useRef, useState } from 'react';

import { useLocale } from '../../localization/locale-provider';
import { ChordPreview } from './chord-sheet';
import { useSubmissionCopy } from './submission-copy';
import { TimingEditor } from './timing-fields.web';

const chords = ['C', 'D', 'Dm', 'E', 'Em', 'F', 'G', 'A', 'Am', 'B7'];
const maxLength = 32_000;
const toolClass = 'min-h-11 min-w-11 rounded-lg border border-edge bg-panel px-2.5 text-label font-semibold text-accent hover:bg-accent-panel focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-45';

export function ChordEditor({ value, onChange, disabled }: {
  value: string; onChange: (value: string) => void; disabled: boolean;
}) {
  const copy = useSubmissionCopy();
  const { messages } = useLocale();
  const preview = useDeferredValue(value);
  const source = useRef<HTMLTextAreaElement>(null);
  const [chord, setChord] = useState('');
  const [error, setError] = useState('');

  function replace(start: number, end: number, insertion: string, cursor: number) {
    const next = value.slice(0, start) + insertion + value.slice(end);
    if (next.length > maxLength) {
      setError(copy.sourceLimit);
      return;
    }
    setError('');
    onChange(next);
    requestAnimationFrame(() => {
      source.current?.focus();
      source.current?.setSelectionRange(cursor, cursor);
    });
  }

  function insertChord(name: string) {
    const input = source.current;
    if (!input) return;
    if (!isChordProChord(name)) {
      setError(copy.invalidChord);
      return;
    }
    const start = input.selectionStart;
    replace(start, start, `[${name}]`, start + name.length + 2);
  }

  function wrapLines(kind: 'verse' | 'chorus') {
    const input = source.current;
    if (!input) return;
    const { selectionStart, selectionEnd } = input;
    const start = selectionStart === 0 ? 0 : value.lastIndexOf('\n', selectionStart - 1) + 1;
    const lastSelected = selectionEnd > selectionStart && value[selectionEnd - 1] === '\n' ? selectionEnd - 1 : selectionEnd;
    const nextLine = value.indexOf('\n', lastSelected);
    const end = nextLine === -1 ? value.length : nextLine;
    const opening = `{start_of_${kind}}\n`;
    replace(start, end, opening + value.slice(start, end) + `\n{end_of_${kind}}`, start + opening.length);
  }

  return (
    <section aria-labelledby="chord-editor-title" className="flex flex-col gap-4">
      <h2 id="chord-editor-title" className="text-section-title font-semibold text-ink">{copy.arrangement}</h2>
      <TimingEditor source={value} disabled={disabled} update={next => {
        if (next.length > maxLength) { setError(copy.sourceLimit); return; }
        setError('');
        const input = source.current;
        if (input) {
          const offset = input.selectionStart;
          const suffix = value.slice(offset);
          const cursor = next.endsWith(suffix) ? next.length - suffix.length : offset;
          const end = cursor + input.selectionEnd - offset;
          requestAnimationFrame(() => input.setSelectionRange(cursor, end));
        }
        onChange(next);
      }} />
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-3 rounded-2xl border border-edge bg-panel p-4">
          <label htmlFor="chord-source" className="text-label font-semibold text-ink">{copy.source}</label>
          <p id="chord-source-help" className="text-caption text-muted">{copy.sourceHint}</p>
          <div role="group" aria-label={copy.tools} className="flex flex-wrap gap-1.5">
            {chords.map((name) => (
              <button key={name} type="button" className={toolClass} disabled={disabled}
                aria-label={`${copy.insert} ${name}`} onClick={() => insertChord(name)}>{name}</button>
            ))}
            <button type="button" className={toolClass} disabled={disabled} onClick={() => wrapLines('verse')}>{messages.verse}</button>
            <button type="button" className={toolClass} disabled={disabled} onClick={() => wrapLines('chorus')}>{messages.chorus}</button>
          </div>
          <div className="flex flex-wrap gap-2">
            <input type="text" value={chord} onChange={(event) => { setChord(event.target.value); setError(''); }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  insertChord(chord.trim());
                }
              }}
              aria-label={copy.customChord} placeholder={copy.customChord} maxLength={32} disabled={disabled} spellCheck={false}
              className="min-h-11 w-36 rounded-lg border border-edge bg-canvas px-3 text-field text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent" />
            <button type="button" className={toolClass} disabled={disabled || !chord.trim()} onClick={() => insertChord(chord.trim())}>
              {copy.insert}
            </button>
          </div>
          {error && <p role="alert" className="text-body text-ink">{error}</p>}
          <textarea id="chord-source" ref={source} value={value}
            onChange={(event) => { setError(''); onChange(event.target.value); }} rows={12} maxLength={maxLength}
            spellCheck={false} disabled={disabled} aria-required="true" aria-describedby="chord-source-help chord-source-length"
            className="min-h-56 w-full resize-y rounded-lg border border-edge bg-canvas p-3 font-mono text-field text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent" />
          <p id="chord-source-length" className="text-right text-caption tabular-nums text-muted">{value.length} / {maxLength}</p>
        </div>
        <div className="min-w-0 rounded-2xl border border-edge bg-panel">
          <h2 className="border-b border-edge px-4 py-3 text-section-title font-semibold text-ink">{copy.preview}</h2>
          <div className="max-h-[36rem] overflow-auto px-4 py-4" tabIndex={0} role="region" aria-label={copy.preview}>
            <ChordPreview source={preview} empty={copy.previewEmpty} />
          </div>
        </div>
      </div>
    </section>
  );
}
