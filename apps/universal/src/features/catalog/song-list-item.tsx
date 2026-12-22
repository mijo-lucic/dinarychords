import { Link, type Href } from 'expo-router';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import { Pressable, Text, View } from 'react-native';

import { themeColors } from '../../components/theme';
import { useTheme } from '../../components/theme-control';
import { focusStyle } from '../../components/ui-styles';
import { useLocale } from '../../localization/locale-provider';

export function SongListItem({ path, title, artist, originalKey, detail }: {
  path?: Href;
  title: string;
  artist?: string;
  originalKey?: string;
  detail?: string;
}) {
  const { messages } = useLocale();
  const { theme } = useTheme();
  const rowClass = 'min-h-[60px] flex-row items-center gap-3 rounded-xl border border-line bg-panel px-4 py-2.5';
  const content = <>
    <View className="min-w-0 flex-1 gap-0.5">
      <Text className="text-body font-semibold text-ink">{title}</Text>
      {artist && <Text className="text-caption text-muted">{artist}</Text>}
      {detail && <Text className="text-caption text-muted">{detail}</Text>}
    </View>
    {originalKey && (
      <Text accessibilityLabel={messages.keyLabel(originalKey)} className="min-w-9 rounded-md bg-accent-panel px-2 py-1 text-center font-mono text-label font-semibold text-accent">
        {originalKey}
      </Text>
    )}
    {path && <ChevronRight aria-hidden color={themeColors[theme].muted} size={16} />}
  </>;

  return (
    <View role="listitem">
      {path ? (
        <Link href={path} asChild>
          <Pressable accessibilityRole="link" className={`${rowClass} active:bg-accent-panel web:hover:border-edge web:hover:bg-surface ${focusStyle}`}>
            {content}
          </Pressable>
        </Link>
      ) : <View className={rowClass}>{content}</View>}
    </View>
  );
}
