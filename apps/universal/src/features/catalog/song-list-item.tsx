import { Link, type Href } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { useLocale } from '../../localization/locale-provider';

export function SongListItem({ path, title, artist, originalKey, detail }: {
  path?: Href;
  title: string;
  artist?: string;
  originalKey?: string;
  detail?: string;
}) {
  const { messages } = useLocale();
  const rowClass = 'min-h-11 flex-row items-center justify-between gap-4 rounded-xl border border-edge bg-panel px-4 py-2.5 sm:px-6';
  const content = <>
    <View className="min-w-0 flex-1 gap-0.5">
      <Text className="text-body font-semibold text-ink">{title}</Text>
      {artist && <Text className="text-caption text-muted">{artist}</Text>}
      {detail && <Text className="text-caption text-muted">{detail}</Text>}
    </View>
    {originalKey && (
      <Text accessibilityLabel={messages.keyLabel(originalKey)} className="rounded-md bg-accent-panel px-2.5 py-1.5 font-mono text-label font-semibold text-accent">
        {originalKey}
      </Text>
    )}
  </>;

  return (
    <View role="listitem">
      {path ? (
        <Link href={path} asChild>
          <Pressable accessibilityRole="link" className={`${rowClass} active:bg-accent-panel web:focus-visible:outline web:focus-visible:outline-2 web:focus-visible:outline-offset-2 web:focus-visible:outline-accent web:hover:border-accent`}>
            {content}
          </Pressable>
        </Link>
      ) : <View className={rowClass}>{content}</View>}
    </View>
  );
}
