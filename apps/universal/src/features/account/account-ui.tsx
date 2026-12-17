import Head from 'expo-router/head';
import type { PropsWithChildren } from 'react';
import { Pressable, Text, View } from 'react-native';

import { PublicPage } from '../../components/public-page';

export const accountLinkClass = 'self-start rounded py-2 text-label font-semibold text-accent web:focus-visible:outline web:focus-visible:outline-2 web:focus-visible:outline-offset-2 web:focus-visible:outline-accent web:hover:underline';

export function AccountPage({ title, children, wide = false }: PropsWithChildren<{ title: string; wide?: boolean }>) {
  return (
    <PublicPage>
      <Head>
        <title>{`${title} | DinaricChords`}</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <View className={`w-full gap-4 ${wide ? '' : 'max-w-[640px]'}`}>
        <Text role="heading" aria-level={1} className="text-page-title font-bold tracking-tight text-ink">{title}</Text>
        {children}
      </View>
    </PublicPage>
  );
}

export function AccountButton({ label, onPress, disabled, primary = false, selected, expanded }: {
  label: string; onPress: () => void; disabled?: boolean; primary?: boolean; selected?: boolean; expanded?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" aria-pressed={selected} accessibilityState={{ expanded }} disabled={disabled} onPress={onPress}
      className={`min-h-11 self-start justify-center rounded-lg border px-4 py-2 web:focus-visible:outline web:focus-visible:outline-2 web:focus-visible:outline-offset-2 web:focus-visible:outline-accent ${primary ? 'border-transparent bg-[#803d16]' : 'border-edge bg-panel'} ${disabled ? 'opacity-45' : 'active:opacity-80'}`}>
      <Text className={`text-label font-semibold ${primary ? 'text-white' : 'text-accent'}`}>{label}</Text>
    </Pressable>
  );
}

export function AccountCheckbox({ label, checked, onChange, disabled }: {
  label: string; checked: boolean; onChange: (value: boolean) => void; disabled?: boolean;
}) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked, disabled }}
      disabled={disabled} onPress={() => onChange(!checked)}
      className="min-h-11 flex-row items-start gap-3 self-start rounded py-2 web:focus-visible:outline web:focus-visible:outline-2 web:focus-visible:outline-accent">
      <View aria-hidden className={`h-6 w-6 items-center justify-center rounded border border-edge ${checked ? 'bg-accent-panel' : 'bg-panel'}`}>
        <Text className="text-label font-bold text-accent">{checked ? '✓' : ''}</Text>
      </View>
      <Text className="flex-1 text-body text-ink">{label}</Text>
    </Pressable>
  );
}
