import { Link } from 'expo-router';
import Head from 'expo-router/head';
import { Text, View } from 'react-native';

import { catalogPath } from '../features/catalog/catalog';
import { PublicPage } from './public-page';

export function SongNotFound() {
  return (
    <PublicPage>
      <Head>
        <title>Stranica nije pronađena | DinaricChords</title>
        <meta name="robots" content="noindex" />
      </Head>
      <View className="items-start gap-4">
        <Text role="heading" aria-level={1} className="text-3xl font-bold tracking-tight text-ink sm:text-5xl">
          Stranica nije pronađena
        </Text>
        <Link href={catalogPath} className="rounded py-2.5 font-semibold text-accent web:focus-visible:outline web:focus-visible:outline-2 web:focus-visible:outline-offset-4 web:focus-visible:outline-accent web:hover:underline">
          Pogledaj katalog pjesama
        </Link>
      </View>
    </PublicPage>
  );
}
