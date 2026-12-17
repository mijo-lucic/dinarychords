import { Link, type Href } from 'expo-router';
import Head from 'expo-router/head';
import { Text, View } from 'react-native';

import { catalogPath } from '../features/catalog/catalog';
import { useLocale } from '../localization/locale-provider';
import { PublicPage } from './public-page';

export function SongNotFound({ href = catalogPath, label }: { href?: Href; label?: string }) {
  const { messages } = useLocale();
  return (
    <PublicPage>
      <Head>
        <title>{`${messages.pageNotFound} | DinaricChords`}</title>
        <meta name="robots" content="noindex" />
      </Head>
      <View className="items-start gap-4">
        <Text role="heading" aria-level={1} className="text-page-title font-bold tracking-tight text-ink">
          {messages.pageNotFound}
        </Text>
        <Link href={href} className="rounded py-2.5 text-label font-semibold text-accent web:focus-visible:outline web:focus-visible:outline-2 web:focus-visible:outline-offset-4 web:focus-visible:outline-accent web:hover:underline">
          {label ?? messages.browseCatalog}
        </Link>
      </View>
    </PublicPage>
  );
}
