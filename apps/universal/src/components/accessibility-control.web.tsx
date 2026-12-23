import Accessibility from 'lucide-react-native/icons/accessibility';
import Check from 'lucide-react-native/icons/check';
import { useEffect, useId, useState } from 'react';

import { useLocale } from '../localization/locale-provider';
import { contrastStorageKey, defaultTextSize, mainContentId, textSizes, textSizeStorageKey, type TextSize } from './accessibility-preferences';
import { domFocusStyle, ToolbarPopover } from './toolbar-popover.web';

function savePreference(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // The setting remains active for the current page.
  }
}

export function SkipLink() {
  const { messages } = useLocale();

  return (
    <a
      href={`#${mainContentId}`}
      className={`sr-only z-20 rounded-lg bg-accent px-4 py-3 text-label font-semibold text-on-accent focus:not-sr-only focus:absolute focus:left-3 focus:top-2 ${domFocusStyle}`}
      onClick={(event) => {
        const content = document.getElementById(mainContentId);
        if (content) {
          event.preventDefault();
          content.focus();
        }
      }}
    >
      {messages.skipToContent}
    </a>
  );
}

export function AccessibilityControl() {
  const { messages } = useLocale();
  const sizeLabelId = useId();
  const [size, setSize] = useState<TextSize>(defaultTextSize);
  const [highContrast, setHighContrast] = useState(false);

  useEffect(() => {
    const html = document.documentElement;
    setSize(textSizes.find((size) => html.dataset.textSize === size) ?? defaultTextSize);
    setHighContrast(html.hasAttribute('data-high-contrast'));
  }, []);

  function changeSize(next: TextSize) {
    document.documentElement.dataset.textSize = next;
    setSize(next);
    savePreference(textSizeStorageKey, next);
  }

  function toggleContrast() {
    const enabled = !highContrast;
    document.documentElement.toggleAttribute('data-high-contrast', enabled);
    setHighContrast(enabled);
    savePreference(contrastStorageKey, String(enabled));
  }

  return (
    <ToolbarPopover
      label={messages.accessibility}
      placement="right-0 top-full mt-2 w-[min(17rem,calc(100vw-1.5rem))] p-3"
      icon={<Accessibility aria-hidden color="currentColor" size={20} />}
    >
      {() => (
        <>
          <div role="group" aria-labelledby={sizeLabelId} className="flex flex-col gap-2">
            <p id={sizeLabelId} className="text-label font-semibold text-ink">{messages.textSize}</p>
            <div className="flex flex-wrap gap-2">
              {textSizes.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={size === option}
                  className={`min-h-11 flex-1 rounded-lg border border-edge bg-panel px-2 text-label font-semibold tabular-nums text-ink hover:bg-surface aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-on-accent ${domFocusStyle}`}
                  onClick={() => changeSize(option)}
                >
                  {option}%
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={highContrast}
            className={`mt-2 flex min-h-11 w-full items-center justify-between gap-2 rounded-lg text-left text-label font-semibold text-ink hover:bg-surface ${domFocusStyle}`}
            onClick={toggleContrast}
          >
            {messages.highContrast}
            <span aria-hidden className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${highContrast ? 'border-accent bg-accent text-on-accent' : 'border-edge bg-panel'}`}>
              {highContrast && <Check color="currentColor" size={16} />}
            </span>
          </button>
        </>
      )}
    </ToolbarPopover>
  );
}
