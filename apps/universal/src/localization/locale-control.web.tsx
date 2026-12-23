import Check from 'lucide-react-native/icons/check';
import Globe from 'lucide-react-native/icons/globe';

import { domFocusStyle, toolbarIconStyle, ToolbarPopover } from '../components/toolbar-popover.web';
import { useLocale } from './locale-provider';
import { localeChoices, locales } from './locales';

export function LocaleControl() {
  const { locale, messages, selectLocale } = useLocale();
  const { languages, scripts } = localeChoices(locale);
  const current = locales[locale];
  const alternateScript = scripts.find((code) => code !== locale);
  const scriptLabel = alternateScript
    ? `${messages.script}: ${messages[current.script]} → ${messages[locales[alternateScript].script]}`
    : undefined;

  return (
    <div className="flex items-center gap-2">
      <ToolbarPopover
        label={`${messages.language}: ${current.name}`}
        panelLabel={messages.language}
        placement="bottom-full left-0 mb-2 w-44 p-1.5 lg:bottom-auto lg:left-auto lg:right-0 lg:top-full lg:mb-0 lg:mt-2"
        icon={<Globe aria-hidden color="currentColor" size={20} />}
      >
        {(close) => languages.map((code) => (
          <button
            key={code}
            type="button"
            lang={code}
            aria-pressed={locale === code}
            className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 text-left text-label font-semibold text-ink hover:bg-surface aria-pressed:bg-accent-panel aria-pressed:text-accent ${domFocusStyle}`}
            onClick={() => {
              selectLocale(code);
              close();
            }}
          >
            {locales[code].name}
            {locale === code && <Check aria-hidden color="currentColor" size={16} />}
          </button>
        ))}
      </ToolbarPopover>
      {alternateScript && (
        <button
          type="button"
          aria-label={scriptLabel}
          title={scriptLabel}
          className={toolbarIconStyle}
          onClick={() => selectLocale(alternateScript)}
        >
          <span aria-hidden className="text-value font-semibold">{current.script === 'latin' ? 'A' : 'Ж'}</span>
        </button>
      )}
    </div>
  );
}
