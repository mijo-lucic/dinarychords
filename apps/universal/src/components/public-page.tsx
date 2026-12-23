import type { PropsWithChildren } from 'react';
import { ScrollView, View } from 'react-native';

import { mainContentId } from './accessibility-preferences';
import { SiteFooter } from './site-footer';

export function PublicPage({ children, wide = false, expandedFooter = false }: PropsWithChildren<{ wide?: boolean; expandedFooter?: boolean }>) {
  const width = wide ? 'max-w-[1224px] pb-0 pt-4 sm:pt-6' : 'max-w-[1040px] pb-8 pt-5 sm:pt-8';

  return (
    <ScrollView className="flex-1 bg-canvas" contentContainerClassName="grow" keyboardShouldPersistTaps="handled">
      <View role="main" nativeID={mainContentId} tabIndex={-1} className={`mx-auto w-full grow px-5 sm:px-9 web:focus-visible:outline web:focus-visible:outline-2 web:focus-visible:-outline-offset-2 web:focus-visible:outline-accent ${width}`}>
        {children}
      </View>
      <SiteFooter expanded={expandedFooter} />
    </ScrollView>
  );
}
