import { parseChordPro, transposeChord } from '@dinaric-chords/chords';
import Head from 'expo-router/head';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { demoSong } from '../demo-song';

const song = parseChordPro(demoSong);
const maxSemitones = 12;

type StepButtonProps = {
  label: string;
  symbol: string;
  disabled: boolean;
  onPress: () => void;
};

function StepButton({ label, symbol, disabled, onPress }: StepButtonProps) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      className="h-12 w-12 items-center justify-center rounded-lg border border-edge bg-canvas active:bg-accent-panel disabled:opacity-50 web:focus-visible:outline web:focus-visible:outline-2 web:focus-visible:outline-offset-2 web:focus-visible:outline-accent web:hover:border-accent"
      disabled={disabled}
      onPress={onPress}
    >
      <Text className="text-2xl leading-7 text-ink" aria-hidden>{symbol}</Text>
    </Pressable>
  );
}

function formatOffset(semitones: number) {
  if (semitones > 0) return `+${semitones}`;
  if (semitones < 0) return `−${Math.abs(semitones)}`;
  return '0';
}

export default function DemoSongPage() {
  const [semitones, setSemitones] = useState(0);
  const preferFlats = semitones < 0;
  const currentKey = transposeChord(song.key, semitones, preferFlats);

  function shift(delta: number) {
    setSemitones((current) => Math.max(-maxSemitones, Math.min(maxSemitones, current + delta)));
  }

  return (
    <ScrollView className="flex-1 bg-canvas">
      <Head>
        <title>{`${song.title} — akordi i tekst | DinaricChords`}</title>
        <meta name="description" content={`Tekst i akordi za demo pjesmu „${song.title}” izvođača ${song.artist}.`} />
      </Head>

      <View role="banner" className="border-b border-edge">
        <View className="mx-auto w-full max-w-[1040px] px-5 py-5 sm:px-9">
          <Text className="text-lg font-bold tracking-tight text-ink">Dinaric<Text className="text-accent">Chords</Text></Text>
        </View>
      </View>

      <View role="main" className="mx-auto w-full max-w-[1040px] px-5 pb-12 pt-9 sm:px-9 sm:pt-14">
        <View className="mb-7 gap-2 sm:mb-9">
          <Text className="text-sm font-semibold uppercase tracking-widest text-accent">Demo pjesma</Text>
          <Text role="heading" aria-level={1} className="text-4xl font-bold leading-tight tracking-tight text-ink sm:text-6xl">
            {song.title}
          </Text>
          <Text className="text-lg text-muted sm:text-xl">{song.artist}</Text>
        </View>

        <View className="gap-5 md:flex-row-reverse md:items-start">
          <View className="rounded-2xl border border-edge bg-panel p-5 md:w-[284px] md:shrink-0">
            <Text role="heading" aria-level={2} className="text-lg font-semibold text-ink">Transponovanje</Text>

            <View className="mt-4 flex-row items-center justify-between gap-3">
              <Text className="text-sm text-muted">Tonalitet</Text>
              <Text aria-live="polite" accessibilityLabel={`Tonalitet ${currentKey}`} className="rounded-md bg-accent-panel px-3 py-1 font-mono text-lg font-bold text-accent">
                {currentKey}
              </Text>
            </View>

            <View className="mt-4 flex-row items-center justify-between gap-2">
              <StepButton label="Spusti za jedan poluton" symbol="−" disabled={semitones === -maxSemitones} onPress={() => shift(-1)} />
              <View className="min-w-0 flex-1 items-center">
                <Text className="font-mono text-lg font-semibold text-ink">{formatOffset(semitones)}</Text>
                <Text className="text-sm text-muted">Polutonovi</Text>
              </View>
              <StepButton label="Podigni za jedan poluton" symbol="+" disabled={semitones === maxSemitones} onPress={() => shift(1)} />
            </View>

            <Pressable
              accessibilityRole="button"
              className="mt-4 min-h-11 items-center justify-center rounded-lg border border-edge active:bg-accent-panel disabled:opacity-50 web:focus-visible:outline web:focus-visible:outline-2 web:focus-visible:outline-offset-2 web:focus-visible:outline-accent web:hover:border-accent"
              disabled={semitones === 0}
              onPress={() => setSemitones(0)}
            >
              <Text className="text-sm font-semibold text-ink">Vrati original ({song.key})</Text>
            </Pressable>
          </View>

          <View className="overflow-hidden rounded-2xl border border-edge bg-panel md:min-w-0 md:flex-1">
            <View className="flex-row flex-wrap items-center justify-between gap-2 border-b border-edge px-5 py-4 sm:px-7">
              <Text role="heading" aria-level={2} className="text-lg font-semibold text-ink">Tekst i akordi</Text>
              <Text className="font-mono text-sm text-muted">ChordPro</Text>
            </View>

            <View className="gap-7 px-5 pb-7 pt-5 sm:px-7">
              {song.sections.map((section, sectionIndex) => (
                <View key={sectionIndex} className="gap-2">
                  <Text role="heading" aria-level={3} className="mb-1 text-sm font-semibold uppercase tracking-widest text-muted">
                    {section.kind === 'chorus' ? 'Refren' : 'Strofa'}
                  </Text>
                  {section.lines.map((line, lineIndex) => (
                    <View key={lineIndex} className="flex-row flex-wrap">
                      {line.map(({ chord, lyric }, segmentIndex) => (
                        <View key={segmentIndex} className="max-w-full">
                          <View className="min-h-6">
                            {chord && (
                              <Text className="font-mono text-base font-semibold leading-6 text-accent">
                                {transposeChord(chord, semitones, preferFlats)}
                              </Text>
                            )}
                          </View>
                          <Text className="font-mono text-base leading-6 text-ink web:whitespace-pre-wrap sm:text-lg">
                            {lyric}
                          </Text>
                        </View>
                      ))}
                    </View>
                  ))}
                </View>
              ))}
            </View>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}
