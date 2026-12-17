import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useLocale } from './locale-provider';
import { localeChoices, locales, type Locale } from './locales';

export function LocaleControl() {
  const { locale, messages, selectLocale } = useLocale();
  const { languages, scripts } = localeChoices(locale);
  const [expanded, setExpanded] = useState(false);

  function pick(code: Locale) {
    selectLocale(code);
    setExpanded(false);
  }

  return (
    <View className="gap-2">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${messages.language}: ${locales[locale].name}`}
        accessibilityState={{ expanded }}
        className="min-h-11 justify-center rounded-md border border-edge bg-panel px-2"
        onPress={() => setExpanded(!expanded)}
      >
        <Text className="text-label font-semibold text-ink">{locales[locale].name}</Text>
      </Pressable>
      {expanded && (
        <View className="gap-2 rounded-md border border-edge bg-panel p-2">
          {languages.map((code) => (
            <Pressable key={code} accessibilityRole="button" accessibilityLanguage={code} accessibilityState={{ selected: locale === code }} className="min-h-11 justify-center px-2" onPress={() => pick(code)}>
              <Text className="text-label text-ink">{locales[code].name}</Text>
            </Pressable>
          ))}
          {scripts.length > 1 && (
            <View className="gap-2 border-t border-edge pt-2">
              <Text className="px-2 text-label font-semibold text-ink">{messages.script}</Text>
              {scripts.map((code) => (
                <Pressable key={code} accessibilityRole="button" accessibilityState={{ selected: locale === code }} className="min-h-11 justify-center px-2" onPress={() => pick(code)}>
                  <Text className="text-label text-ink">{messages[locales[code].script]}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      )}
    </View>
  );
}
