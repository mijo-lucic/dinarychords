import { Link, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { useLocale } from '../../localization/locale-provider';
import { catalogPath } from './catalog-paths';

export type CatalogFilters = { artist: string; initial: string };

const alphabet = 'A B C Č Ć D DŽ Đ E F G H I J K L LJ M N NJ O P Q R S Š T U V W X Y Z Ž'.split(' ');
const cyrillic = 'А Б Ц Ч Ћ Д Џ Ђ Е Ф Г Х И Ј К Л Љ М Н Њ О П - Р С Ш Т У В - - - З Ж'.split(' ');
const latinByCyrillic = new Map(cyrillic.map((letter, index) => [letter, alphabet[index]]));
latinByCyrillic.delete('-');

const maxArtistLength = 200;
const focusClass = 'web:focus-visible:outline web:focus-visible:outline-2 web:focus-visible:outline-offset-2 web:focus-visible:outline-accent';

export function parseArtistFilter(value: unknown) {
  return typeof value === 'string' ? value.replaceAll('\0', '').trim().slice(0, maxArtistLength) : '';
}

export function parseArtistInitial(value: unknown) {
  const letter = typeof value === 'string' ? value.trim().normalize().toUpperCase() : '';
  return alphabet.includes(letter) ? letter : '';
}

function normalizeArtist(name: string) {
  return name.normalize().toUpperCase()
    .replace(/[А-ЯЂЈЉЊЋЏ]/g, (letter) => latinByCyrillic.get(letter) ?? letter)
    .replaceAll('Đ', 'DJ').normalize('NFD').replace(/\p{M}/gu, '')
    .replace(/[^A-Z0-9]+/g, ' ').trim().replace(/\bMOLL\b/g, 'MOL');
}

export function matchesCatalogFilters(name: string, filters: CatalogFilters) {
  if (filters.initial) {
    const artist = name.normalize().toUpperCase();
    const initial = latinByCyrillic.get(artist.charAt(0)) ?? (/^(DŽ|LJ|NJ)/.exec(artist)?.[0] || artist.charAt(0));
    if (initial !== filters.initial) return false;
  }

  const term = normalizeArtist(filters.artist);
  return !filters.artist || (term !== '' && normalizeArtist(name).includes(term));
}

export function catalogHref({ artist, initial }: CatalogFilters, page = 1) {
  if (!artist && !initial && page === 1) return catalogPath;

  return {
    pathname: catalogPath,
    params: {
      ...(artist && { artist }),
      ...(initial && { initial }),
      ...(page > 1 && { page: String(page) }),
    },
  } as const;
}

export function CatalogFilterControls({ artist, initial }: CatalogFilters) {
  const { messages } = useLocale();
  const router = useRouter();
  const [input, setInput] = useState(artist);

  useEffect(() => setInput(artist), [artist]);

  function submit() {
    const term = parseArtistFilter(input);
    setInput(term);
    router.navigate(catalogHref({ artist: term, initial }));
  }

  return (
    <View className="gap-5 rounded-xl border border-edge bg-panel p-4 sm:p-6">
      <View accessibilityRole="search" className="gap-2">
        <Text nativeID="catalog-artist-label" className="text-label font-semibold text-ink">{messages.catalogArtistName}</Text>
        <View className="flex-row flex-wrap gap-2">
          <TextInput
            aria-labelledby="catalog-artist-label"
            accessibilityLabel={messages.catalogArtistName}
            autoCorrect={false}
            className={`min-h-11 min-w-40 flex-1 rounded-lg border border-edge bg-canvas px-3 text-field text-ink ${focusClass}`}
            maxLength={maxArtistLength}
            onChangeText={setInput}
            onSubmitEditing={submit}
            returnKeyType="search"
            value={input}
          />
          <Pressable accessibilityRole="button" className={`min-h-11 justify-center rounded-lg border border-accent bg-accent-panel px-4 active:opacity-80 ${focusClass}`} onPress={submit}>
            <Text className="text-label font-semibold text-accent">{messages.searchButton}</Text>
          </Pressable>
        </View>
      </View>

      <View role="navigation" aria-labelledby="catalog-alphabet-label" className="gap-2">
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          <Text nativeID="catalog-alphabet-label" className="text-label font-semibold text-ink">{messages.catalogArtistInitial}</Text>
          {(artist || initial) !== '' && (
            <Link href={catalogPath} className={`rounded py-1 text-label font-semibold text-accent web:hover:underline ${focusClass}`}>
              {messages.catalogClearFilters}
            </Link>
          )}
        </View>
        <View className="flex-row flex-wrap gap-1.5">
          {['', ...alphabet].map((letter) => {
            const selected = letter === initial;
            return (
              <Link key={letter} href={catalogHref({ artist, initial: letter })} asChild>
                <Pressable
                  accessibilityRole="link"
                  aria-current={selected ? 'true' : undefined}
                  className={`min-h-11 min-w-11 items-center justify-center rounded-md border px-2.5 ${focusClass} ${selected ? 'border-accent bg-accent-panel' : 'border-edge bg-canvas active:bg-accent-panel web:hover:border-accent'}`}
                >
                  <Text className={`text-label font-semibold ${selected ? 'text-accent' : 'text-ink'}`}>{letter || messages.catalogAllInitials}</Text>
                </Pressable>
              </Link>
            );
          })}
        </View>
      </View>
    </View>
  );
}
