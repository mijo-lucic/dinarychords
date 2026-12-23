import { useRouter } from 'expo-router';
import Search from 'lucide-react-native/icons/search';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { themeColors } from '../../components/theme';
import { useTheme } from '../../components/theme-control';
import { fieldStyle, primaryActionStyle } from '../../components/ui-styles';
import { useLocale } from '../../localization/locale-provider';
import { searchPath } from './catalog-paths';

export const maxQueryLength = 120;

export function searchHref(query: string, page = 1) {
  return { pathname: searchPath, params: { q: query, ...(page > 1 && { page: String(page) }) } } as const;
}

export function CatalogSearchForm({ query = '', showLabel = true }: { query?: string; showLabel?: boolean }) {
  const { messages } = useLocale();
  const { theme } = useTheme();
  const router = useRouter();
  const [input, setInput] = useState(query);

  function submit() {
    const term = input.trim();
    router.navigate(term ? searchHref(term) : searchPath);
  }

  return (
    <View accessibilityRole="search" className="w-full max-w-xl gap-2">
      {showLabel && <Text nativeID="catalog-search-label" className="text-label font-semibold text-ink">{messages.searchInput}</Text>}
      <View className="flex-row flex-wrap items-center gap-2">
        <View className="min-w-[172px] flex-1 justify-center web:min-w-[min(100%,calc(10.75rem*var(--text-scale,1)))]">
          <TextInput
            aria-labelledby={showLabel ? 'catalog-search-label' : undefined}
            accessibilityLabel={messages.searchInput}
            autoCapitalize="none"
            autoCorrect={false}
            className={`${fieldStyle} min-w-0 pl-10`}
            maxLength={maxQueryLength}
            onChangeText={setInput}
            onSubmitEditing={submit}
            placeholder={showLabel ? undefined : messages.searchInput}
            placeholderTextColor={themeColors[theme].muted}
            returnKeyType="search"
            value={input}
          />
          <View aria-hidden pointerEvents="none" className="absolute left-3">
            <Search color={themeColors[theme].muted} size={17} />
          </View>
        </View>
        <Pressable accessibilityRole="button" className={primaryActionStyle} onPress={submit}>
          <Text className="text-label font-bold text-on-accent">{messages.searchButton}</Text>
        </Pressable>
      </View>
    </View>
  );
}
