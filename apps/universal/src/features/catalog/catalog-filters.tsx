import { Link, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { fieldStyle, focusStyle } from '../../components/ui-styles';
import { useLocale } from '../../localization/locale-provider';
import { CatalogGenreFilter } from './catalog-genre-filter.web';
import { catalogPath } from './catalog-paths';

export type CatalogFilters = { artist: string; initial: string; genre: string };

const alphabet = 'A B C Č Ć D DŽ Đ E F G H I J K L LJ M N NJ O P Q R S Š T U V W X Y Z Ž'.split(' ');
const cyrillic = 'А Б Ц Ч Ћ Д Џ Ђ Е Ф Г Х И Ј К Л Љ М Н Њ О П - Р С Ш Т У В - - - З Ж'.split(' ');
const latinByCyrillic = new Map(cyrillic.map((letter, index) => [letter, alphabet[index]]));
latinByCyrillic.delete('-');

const maxArtistLength = 200;
const maxGenreLength = 50;

export function parseArtistFilter(value: unknown) {
  return typeof value === 'string' ? value.replaceAll('\0', '').trim().slice(0, maxArtistLength) : '';
}

export function parseArtistInitial(value: unknown) {
  const letter = typeof value === 'string' ? value.trim().normalize().toUpperCase() : '';
  return alphabet.includes(letter) ? letter : '';
}

export function parseGenreFilter(value: unknown) {
  return typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f-\u009f]/g, '').trim().slice(0, maxGenreLength) : '';
}

function normalizeArtist(name: string) {
  return name.normalize().toUpperCase()
    .replace(/[А-ЯЂЈЉЊЋЏ]/g, (letter) => latinByCyrillic.get(letter) ?? letter)
    .replaceAll('Đ', 'DJ').normalize('NFD').replace(/\p{M}/gu, '')
    .replace(/[^A-Z0-9]+/g, ' ').trim().replace(/\bMOLL\b/g, 'MOL');
}

export function matchesCatalogFilters(name: string, filters: Omit<CatalogFilters, 'genre'> & { genre?: string }, genres?: readonly string[]) {
  if (filters.initial) {
    const artist = name.normalize().toUpperCase();
    const initial = latinByCyrillic.get(artist.charAt(0)) ?? (/^(DŽ|LJ|NJ)/.exec(artist)?.[0] || artist.charAt(0));
    if (initial !== filters.initial) return false;
  }

  const term = normalizeArtist(filters.artist);
  if (filters.artist && (!term || !normalizeArtist(name).includes(term))) return false;

  const genre = filters.genre?.toLowerCase();
  return !genre || genres?.some((label) => label.toLowerCase() === genre) === true;
}

export function catalogHref({ artist, initial, genre }: CatalogFilters, page = 1) {
  if (!artist && !initial && !genre && page === 1) return catalogPath;

  return {
    pathname: catalogPath,
    params: {
      ...(artist && { artist }),
      ...(initial && { initial }),
      ...(genre && { genre }),
      ...(page > 1 && { page: String(page) }),
    },
  } as const;
}

export function CatalogFilterControls({ artist, initial, genre }: CatalogFilters) {
  const { messages } = useLocale();
  const router = useRouter();
  const [artistInput, setArtistInput] = useState(artist);
  useEffect(() => setArtistInput(artist), [artist]);

  function applyFilters(genreName: string) {
    const artistName = parseArtistFilter(artistInput);
    setArtistInput(artistName);
    router.navigate(catalogHref({ artist: artistName, initial, genre: genreName }));
  }

  const submit = () => applyFilters(genre);

  return (
    <View className="gap-4 rounded-2xl border border-line bg-panel p-4 sm:p-5">
      <View accessibilityRole="search" className="max-w-xl gap-2 sm:flex-row sm:items-end">
        <View className="min-w-0 gap-2 sm:flex-1">
          <Text nativeID="catalog-artist-label" className="text-label font-semibold text-ink">{messages.catalogArtistName}</Text>
          <TextInput
            aria-labelledby="catalog-artist-label"
            accessibilityLabel={messages.catalogArtistName}
            autoCorrect={false}
            className={fieldStyle}
            maxLength={maxArtistLength}
            onChangeText={setArtistInput}
            onSubmitEditing={submit}
            returnKeyType="search"
            value={artistInput}
          />
        </View>
        <CatalogGenreFilter value={genre} onChange={applyFilters} />
        <Pressable accessibilityRole="button" className={`min-h-11 self-start justify-center rounded-lg bg-accent-panel px-4 active:opacity-80 sm:self-auto web:hover:bg-surface ${focusStyle}`} onPress={submit}>
          <Text className="text-label font-semibold text-accent">{messages.searchButton}</Text>
        </Pressable>
      </View>

      <View role="navigation" aria-labelledby="catalog-alphabet-label" className="gap-2 border-t border-line pt-3">
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          <Text nativeID="catalog-alphabet-label" className="text-label font-semibold text-ink">{messages.catalogArtistInitial}</Text>
          {(artist || initial || genre) !== '' && (
            <Link href={catalogPath} className={`rounded py-1 text-label font-semibold text-accent web:hover:underline ${focusStyle}`}>
              {messages.catalogClearFilters}
            </Link>
          )}
        </View>
        <View className="flex-row flex-wrap gap-1.5">
          {['', ...alphabet].map((letter) => {
            const selected = letter === initial;
            return (
              <Link key={letter} href={catalogHref({ artist, initial: letter, genre })} asChild>
                <Pressable
                  accessibilityRole="link"
                  aria-current={selected ? 'true' : undefined}
                  className={`min-h-11 min-w-11 items-center justify-center rounded-lg px-2.5 ${focusStyle} ${selected ? 'bg-accent' : 'bg-surface active:bg-accent-panel web:hover:bg-accent-panel'}`}
                >
                  <Text className={`text-label font-semibold ${selected ? 'text-on-accent' : 'text-ink'}`}>{letter || messages.catalogAllInitials}</Text>
                </Pressable>
              </Link>
            );
          })}
        </View>
      </View>
    </View>
  );
}
