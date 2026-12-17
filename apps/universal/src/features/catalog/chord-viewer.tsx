import { parseChordPro, transposeChord } from '@dinaric-chords/chords';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useLocale } from '../../localization/locale-provider';
import type { PublicSong } from './catalog';
import { ChordSheet } from './chord-sheet';
import { Performance } from './performance.web';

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
      <Text className="text-value text-ink" aria-hidden>{symbol}</Text>
    </Pressable>
  );
}

function formatOffset(semitones: number) {
  if (semitones > 0) return `+${semitones}`;
  if (semitones < 0) return `−${Math.abs(semitones)}`;
  return '0';
}

export function ChordViewer({ title, artist, originalKey, chordPro }: Pick<PublicSong, 'title' | 'artist' | 'originalKey' | 'chordPro'>) {
  const { messages } = useLocale();
  const song = useMemo(() => parseChordPro(chordPro, { title, artist, key: originalKey }), [chordPro, title, artist, originalKey]);
  const [semitones, setSemitones] = useState(0);
  const preferFlats = semitones < 0;
  const currentKey = transposeChord(song.key, semitones, preferFlats);

  function shift(delta: number) {
    setSemitones((current) => Math.max(-maxSemitones, Math.min(maxSemitones, current + delta)));
  }

  return (
    <View className="gap-5 md:flex-row-reverse md:items-start">
      <View className="rounded-2xl border border-edge bg-panel p-5 md:w-[284px] md:shrink-0">
        {song.sections.some(s => s.lines.length) && <Performance key={chordPro} source={chordPro}
          sections={song.sections} title={song.title} songKey={currentKey} semitones={semitones} />}
        <Text role="heading" aria-level={2} className="text-section-title font-semibold text-ink">{messages.transpose}</Text>

        <View className="mt-4 flex-row items-center justify-between gap-3">
          <Text className="text-caption text-muted">{messages.key}</Text>
          <Text aria-live="polite" accessibilityLabel={messages.keyLabel(currentKey)} className="rounded-md bg-accent-panel px-3 py-1 font-mono text-body font-bold text-accent">
            {currentKey}
          </Text>
        </View>

        <View className="mt-4 flex-row items-center justify-between gap-2">
          <StepButton label={messages.lowerSemitone} symbol="−" disabled={semitones === -maxSemitones} onPress={() => shift(-1)} />
          <View className="min-w-0 flex-1 items-center">
            <Text className="font-mono text-body font-semibold text-ink">{formatOffset(semitones)}</Text>
            <Text className="text-caption text-muted">{messages.semitones}</Text>
          </View>
          <StepButton label={messages.raiseSemitone} symbol="+" disabled={semitones === maxSemitones} onPress={() => shift(1)} />
        </View>

        <Pressable
          accessibilityRole="button"
          className="mt-4 min-h-11 items-center justify-center rounded-lg border border-edge active:bg-accent-panel disabled:opacity-50 web:focus-visible:outline web:focus-visible:outline-2 web:focus-visible:outline-offset-2 web:focus-visible:outline-accent web:hover:border-accent"
          disabled={semitones === 0}
          onPress={() => setSemitones(0)}
        >
          <Text className="text-label font-semibold text-ink">{messages.resetKey(song.key)}</Text>
        </Pressable>
      </View>

      <View className="overflow-hidden rounded-2xl border border-edge bg-panel md:min-w-0 md:flex-1">
        <View className="border-b border-edge px-5 py-3 sm:px-7">
          <Text role="heading" aria-level={2} className="text-section-title font-semibold text-ink">{messages.lyricsWithChords}</Text>
        </View>

        <View className="px-5 pb-5 pt-4 sm:px-7">
          <ChordSheet sections={song.sections} semitones={semitones} />
        </View>
      </View>
    </View>
  );
}
