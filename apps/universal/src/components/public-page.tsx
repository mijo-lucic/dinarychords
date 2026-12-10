import { Link } from 'expo-router';
import type { PropsWithChildren } from 'react';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';

import { catalogPath, searchPath } from '../features/catalog/catalog-paths';
import { LocaleControl } from '../localization/locale-control';
import { useLocale } from '../localization/locale-provider';
import { ThemeToggle } from './theme-control';

const siteLogo = require('../../assets/logo.png');

export function PublicPage({ children, wide = false }: PropsWithChildren<{ wide?: boolean }>) {
  const { messages } = useLocale();
  const width = wide ? 'max-w-[1224px]' : 'max-w-[1040px]';

  return (
    <ScrollView className="flex-1 bg-canvas" keyboardShouldPersistTaps="handled">
      <View role="banner" className="border-b border-edge">
        <View className={`mx-auto w-full ${width} flex-row flex-wrap items-center justify-between gap-x-5 gap-y-2 px-5 py-3 sm:px-9`}>
          <Link href="/" asChild>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="DinaricChords"
              className="min-h-11 flex-row items-center gap-2.5 rounded web:focus-visible:outline web:focus-visible:outline-2 web:focus-visible:outline-offset-4 web:focus-visible:outline-accent"
            >
              <Image
                source={siteLogo}
                defaultSource={siteLogo}
                resizeMode="contain"
                style={{ width: 42, height: 36, flexShrink: 0 }}
                aria-hidden
              />
              <Text className="text-lg font-bold tracking-tight text-ink">
                Dinaric<Text className="text-accent">Chords</Text>
              </Text>
            </Pressable>
          </Link>
          <View className="flex-row flex-wrap items-center gap-2">
            <View role="navigation" className="flex-row flex-wrap items-center">
              <Link href={catalogPath} className="rounded px-2 py-3 text-sm font-semibold text-accent web:focus-visible:outline web:focus-visible:outline-2 web:focus-visible:outline-accent web:hover:underline">
                {messages.catalog}
              </Link>
              <Link href={searchPath} className="rounded px-2 py-3 text-sm font-semibold text-accent web:focus-visible:outline web:focus-visible:outline-2 web:focus-visible:outline-offset-2 web:focus-visible:outline-accent web:hover:underline">
                {messages.search}
              </Link>
            </View>
            <View className="flex-row flex-wrap items-center gap-2">
              <LocaleControl />
              <ThemeToggle />
            </View>
          </View>
        </View>
      </View>

      <View role="main" className={`mx-auto w-full ${width} px-5 sm:px-9 ${wide ? 'pb-0 pt-5 sm:pt-8' : 'pb-12 pt-9 sm:pt-14'}`}>
        {children}
      </View>
    </ScrollView>
  );
}
