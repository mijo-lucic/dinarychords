import Check from 'lucide-react-native/icons/check';
import Globe from 'lucide-react-native/icons/globe';
import { useEffect, useId, useRef, useState } from 'react';

import { useLocale } from './locale-provider';
import { localeChoices, locales } from './locales';

const focusClass = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';
const iconButton = `inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-surface text-accent hover:bg-accent-panel active:bg-accent-panel ${focusClass}`;

export function LocaleControl() {
  const { locale, messages, selectLocale } = useLocale();
  const { languages, scripts } = localeChoices(locale);
  const [open, setOpen] = useState(false);
  const choicesId = useId();
  const languageControl = useRef<HTMLDivElement>(null);
  const languageButton = useRef<HTMLButtonElement>(null);
  const current = locales[locale];
  const alternateScript = scripts.find((code) => code !== locale);
  const languageLabel = `${messages.language}: ${current.name}`;
  const scriptLabel = alternateScript
    ? `${messages.script}: ${messages[current.script]} → ${messages[locales[alternateScript].script]}`
    : undefined;

  useEffect(() => {
    if (!open) return;

    function dismissOutside(event: PointerEvent) {
      if (event.target instanceof Node && !languageControl.current?.contains(event.target)) setOpen(false);
    }

    document.addEventListener('pointerdown', dismissOutside);
    return () => document.removeEventListener('pointerdown', dismissOutside);
  }, [open]);

  return (
    <div className="flex items-center gap-2">
      <div
        ref={languageControl}
        className="relative"
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
        }}
        onKeyDown={(event) => {
          if (!open || event.key !== 'Escape') return;
          event.preventDefault();
          event.stopPropagation();
          languageButton.current?.focus();
          setOpen(false);
        }}
      >
        <button
          ref={languageButton}
          type="button"
          aria-label={languageLabel}
          aria-expanded={open}
          aria-controls={choicesId}
          title={languageLabel}
          className={`${iconButton} aria-expanded:bg-accent-panel`}
          onClick={() => setOpen((expanded) => !expanded)}
        >
          <Globe aria-hidden color="currentColor" size={20} />
        </button>
        <div
          id={choicesId}
          hidden={!open}
          role="group"
          aria-label={messages.language}
          className="absolute bottom-full left-0 z-10 mb-2 w-44 rounded-xl border border-line bg-panel p-1.5 shadow-lg lg:bottom-auto lg:left-auto lg:right-0 lg:top-full lg:mb-0 lg:mt-2"
        >
          {languages.map((code) => (
            <button
              key={code}
              type="button"
              lang={code}
              aria-pressed={locale === code}
              className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 text-left text-label font-semibold text-ink hover:bg-surface aria-pressed:bg-accent-panel aria-pressed:text-accent ${focusClass}`}
              onClick={() => {
                selectLocale(code);
                languageButton.current?.focus();
                setOpen(false);
              }}
            >
              {locales[code].name}
              {locale === code && <Check aria-hidden color="currentColor" size={16} />}
            </button>
          ))}
        </div>
      </div>
      {alternateScript && (
        <button
          type="button"
          aria-label={scriptLabel}
          title={scriptLabel}
          className={iconButton}
          onClick={() => selectLocale(alternateScript)}
        >
          <span aria-hidden className="text-value font-semibold">{current.script === 'latin' ? 'A' : 'Ж'}</span>
        </button>
      )}
    </div>
  );
}
