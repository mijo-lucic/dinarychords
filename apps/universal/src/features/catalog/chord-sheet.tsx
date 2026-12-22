import { parseChordProDocument, transposeChord, type ChordSection } from '@dinaric-chords/chords';
import { useMemo } from 'react';
import { Text, View } from 'react-native';

import { useLocale } from '../../localization/locale-provider';

export function ChordSheet({ sections, semitones = 0, performing = false }: {
  sections: ChordSection[]; semitones?: number; performing?: boolean;
}) {
  const { messages } = useLocale();
  return (
    <View className="gap-5">
      {sections.map((section, sectionIndex) => (
        <View key={sectionIndex} className={`gap-2 ${sectionIndex > 0 ? 'border-t border-line pt-4' : ''}`}>
          <Text role="heading" aria-level={3} className={`mb-1 self-start rounded-md px-2 py-1 text-subsection-title font-semibold ${section.kind === 'chorus' ? 'bg-accent-panel text-accent' : 'bg-surface text-muted'}`}>
            {section.kind === 'chorus' ? messages.chorus : messages.verse}
          </Text>
          {section.lines.map((line, lineIndex) => (
            <View key={lineIndex} nativeID={performing ? `score-${sectionIndex}-${lineIndex}` : undefined} className="flex-row flex-wrap">
              {line.map(({ chord, lyric }, segmentIndex) => (
                <View key={segmentIndex} className="max-w-full">
                  <View className="min-h-[1.3125rem]">
                    {chord && (
                      <Text className="font-mono text-reading font-semibold text-accent web:break-words">
                        {transposeChord(chord, semitones, semitones < 0)}
                      </Text>
                    )}
                  </View>
                  <Text className="font-mono text-reading text-ink web:whitespace-pre-wrap web:break-words">{lyric}</Text>
                </View>
              ))}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

export function ChordPreview({ source, empty }: { source: string; empty: string }) {
  const sections = useMemo(() => parseChordProDocument(source).sections.filter((section) => section.lines.length), [source]);
  return sections.length ? <ChordSheet sections={sections} /> : <Text className="text-body text-muted">{empty}</Text>;
}
