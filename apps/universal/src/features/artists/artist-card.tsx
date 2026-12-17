import { Link } from 'expo-router';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import { Pressable, Text, View } from 'react-native';

import { themeColors } from '../../components/theme';
import { useTheme } from '../../components/theme-control';
import { useLocale } from '../../localization/locale-provider';
import { artistPath } from '../catalog/catalog-paths';
import type { PublicArtist } from './artist-catalog';

export function ArtistMonogram({ name, large = false }: { name: string; large?: boolean }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((word) => Array.from(word)[0]).join('').toUpperCase();
  const size = large ? 'h-20 w-20 rounded-2xl' : 'h-12 w-12 rounded-xl';

  return (
    <View aria-hidden className={`${size} shrink-0 items-center justify-center bg-accent-panel`}>
      <Text className={`${large ? 'text-value' : 'text-label'} font-bold text-accent`}>{initials}</Text>
    </View>
  );
}

export function ArtistSongCount({ count }: { count: number }) {
  const { messages, formatInteger } = useLocale();
  return <Text className="text-caption text-muted">{messages.songs} · {formatInteger(count)}</Text>;
}

export function ArtistCard({ artist }: { artist: PublicArtist }) {
  const { theme } = useTheme();

  return (
    <View role="listitem">
      <Link href={artistPath(artist.slug)} asChild>
        <Pressable accessibilityRole="link" className="min-h-20 flex-1 flex-row items-center gap-3 rounded-xl border border-edge bg-panel p-3 active:bg-accent-panel sm:p-4 web:focus-visible:outline web:focus-visible:outline-2 web:focus-visible:outline-offset-2 web:focus-visible:outline-accent web:hover:border-accent">
          <ArtistMonogram name={artist.name} />
          <View className="min-w-0 flex-1 gap-0.5">
            <Text className="text-section-title font-semibold text-ink">{artist.name}</Text>
            <ArtistSongCount count={artist.songs.length} />
          </View>
          <ChevronRight aria-hidden size={18} color={themeColors[theme].accent} />
        </Pressable>
      </Link>
    </View>
  );
}
