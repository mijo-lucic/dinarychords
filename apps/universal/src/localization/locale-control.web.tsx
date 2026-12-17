import { View } from 'react-native';

import { useLocale } from './locale-provider';
import { localeChoices, locales, parseLocale } from './locales';

const selectClass = 'min-h-11 max-w-full cursor-pointer rounded-md border border-edge bg-panel px-2 text-label font-semibold text-ink hover:border-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

export function LocaleControl() {
  const { locale, messages, selectLocale } = useLocale();
  const { languages, scripts } = localeChoices(locale);

  return (
    <View className="flex-row flex-wrap items-center gap-2">
      <select
        aria-label={messages.language}
        className={selectClass}
        value={locale}
        onChange={(event) => selectLocale(parseLocale(event.currentTarget.value))}
      >
        {languages.map((code) => <option key={code} value={code} lang={code}>{locales[code].name}</option>)}
      </select>
      {scripts.length > 1 && (
        <select
          aria-label={messages.script}
          className={selectClass}
          value={locale}
          onChange={(event) => selectLocale(parseLocale(event.currentTarget.value))}
        >
          {scripts.map((code) => <option key={code} value={code}>{messages[locales[code].script]}</option>)}
        </select>
      )}
    </View>
  );
}
