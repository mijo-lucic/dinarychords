import type { PropsWithChildren } from 'react';
import { ScrollView, View } from 'react-native';

export function PublicPage({ children, wide = false }: PropsWithChildren<{ wide?: boolean }>) {
  const width = wide ? 'max-w-[1224px] pb-0 pt-5 sm:pt-8' : 'max-w-[1040px] pb-12 pt-9 sm:pt-14';

  return (
    <ScrollView className="flex-1 bg-canvas" keyboardShouldPersistTaps="handled">
      <View role="main" className={`mx-auto w-full px-5 sm:px-9 ${width}`}>
        {children}
      </View>
    </ScrollView>
  );
}
