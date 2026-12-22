import { parseChordPro, transposeChord } from '@dinaric-chords/chords';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { focusStyle } from '../../components/ui-styles';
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
      className={`h-11 w-11 items-center justify-center rounded-lg border border-edge bg-panel active:bg-accent-panel disabled:opacity-50 web:hover:bg-accent-panel ${focusStyle}`}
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
    <View className="gap-4 md:flex-row-reverse md:items-start">
      <View className="gap-3 rounded-2xl border border-line bg-surface p-4 md:w-60 md:shrink-0">
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          <Text role="heading" aria-level={2} className="min-w-0 shrink text-section-title font-semibold text-ink">{messages.transpose}</Text>
          <Text aria-live="polite" accessibilityLabel={messages.keyLabel(currentKey)} className="rounded-md bg-accent-panel px-2.5 py-1 font-mono text-body font-bold text-accent">
            {currentKey}
          </Text>
        </View>
        <View className="flex-row flex-wrap items-center gap-x-4 gap-y-2">
          <View className="min-w-[160px] flex-1 flex-row items-center justify-between gap-1">
            <StepButton label={messages.lowerSemitone} symbol="−" disabled={semitones === -maxSemitones} onPress={() => shift(-1)} />
            <View className="min-w-0 flex-1 items-center">
              <Text className="font-mono text-body font-semibold text-ink">{formatOffset(semitones)}</Text>
              <Text className="text-center text-caption text-muted">{messages.semitones}</Text>
            </View>
            <StepButton label={messages.raiseSemitone} symbol="+" disabled={semitones === maxSemitones} onPress={() => shift(1)} />
          </View>
          <Pressable
            accessibilityRole="button"
            className={`min-h-11 justify-center rounded-lg px-2 active:bg-accent-panel disabled:opacity-50 md:w-full md:items-center web:hover:bg-accent-panel ${focusStyle}`}
            disabled={semitones === 0}
            onPress={() => setSemitones(0)}
          >
            <Text className="text-label font-semibold text-accent">{messages.resetKey(song.key)}</Text>
          </Pressable>
        </View>
        {song.sections.some(s => s.lines.length) && <Performance key={chordPro} source={chordPro}
          sections={song.sections} title={song.title} songKey={currentKey} semitones={semitones} />}
      </View>

      <View className="overflow-hidden rounded-2xl border border-line bg-panel md:min-w-0 md:flex-1">
        <View className="border-b border-line px-4 py-3 sm:px-7">
          <Text role="heading" aria-level={2} className="text-section-title font-semibold text-ink">{messages.lyricsWithChords}</Text>
        </View>

        <View className="px-4 pb-5 pt-4 sm:px-7">
          <ChordSheet sections={song.sections} semitones={semitones} />
        </View>
      </View>
    </View>
  );
}
