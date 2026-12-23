import { Text } from 'react-native';

import { useLocale } from '../../localization/locale-provider';

export function SongGenres({ genres }: { genres?: readonly string[] }) {
  const { messages } = useLocale();
  if (!genres?.length) return null;

  return (
    <Text className="text-caption text-muted web:break-words">
      <Text className="font-semibold">{messages.genres}</Text>{' · '}{genres.join(', ')}
    </Text>
  );
}
