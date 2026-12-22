import { Link } from 'expo-router';
import Head from 'expo-router/head';
import ArrowRight from 'lucide-react-native/icons/arrow-right';
import Guitar from 'lucide-react-native/icons/guitar';
import ListMusic from 'lucide-react-native/icons/list-music';
import Music from 'lucide-react-native/icons/music';
import Plus from 'lucide-react-native/icons/plus';
import Smartphone from 'lucide-react-native/icons/smartphone';
import Users from 'lucide-react-native/icons/users';
import { Image, Pressable, Text, View } from 'react-native';

import { PublicPage } from '../../components/public-page';
import { themeColors } from '../../components/theme';
import { useTheme } from '../../components/theme-control';
import { focusStyle } from '../../components/ui-styles';
import { useLocale } from '../../localization/locale-provider';
import { useAccountCopy } from '../account/account-copy';
import { catalogPath, publicUrl } from '../catalog/catalog-paths';
import { CatalogSearchForm } from '../catalog/catalog-search-form';

const heroImage = require('../../../assets/acoustic-hero.jpg');
const sampleStats = [
  { label: 'songCount', value: 1240, Icon: Music },
  { label: 'artistCount', value: 310, Icon: Guitar },
  { label: 'arrangementCount', value: 1580, Icon: ListMusic },
  { label: 'contributorCount', value: 86, Icon: Users },
] as const;

const textAction = `min-h-11 flex-row items-center gap-2 self-start rounded-lg px-2 active:bg-accent-panel web:hover:bg-accent-panel ${focusStyle}`;

function LandingHero() {
  const { messages } = useLocale();
  const { theme } = useTheme();

  return (
    <View className="relative overflow-hidden rounded-3xl border border-line bg-panel md:min-h-[320px] md:flex-row">
      <View className="min-w-0 justify-center gap-4 px-5 pb-4 pt-6 sm:px-8 md:w-[57%] md:py-8">
        <View className="gap-2">
          <Text role="heading" aria-level={1} className="text-page-title font-bold tracking-tight text-ink">
            {messages.findSong}{'\n'}<Text className="text-accent">{messages.startPlaying}</Text>
          </Text>
          <Text className="max-w-[34ch] text-body text-muted">{messages.homeDescription}</Text>
        </View>
        <CatalogSearchForm showLabel={false} />
        <Link href={catalogPath} asChild>
          <Pressable className={`${textAction} -ml-2`}>
            <Text className="text-label font-semibold text-accent">{messages.browseCatalog}</Text>
            <ArrowRight aria-hidden color={themeColors[theme].accent} size={16} />
          </Pressable>
        </Link>
      </View>
      <View aria-hidden pointerEvents="none" className="relative h-36 overflow-hidden bg-surface sm:h-44 md:h-auto md:flex-1">
        <Image source={heroImage} defaultSource={heroImage} resizeMode="cover" style={{ position: 'absolute', width: '100%', height: '100%' }} />
      </View>
    </View>
  );
}

function CatalogStats() {
  const { messages, formatInteger } = useLocale();
  const { theme } = useTheme();

  return (
    <View role="region" aria-labelledby="catalog-stats" className="gap-3">
      <View className="flex-row flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <Text nativeID="catalog-stats" role="heading" aria-level={2} className="text-section-title font-bold text-ink">
          {messages.catalogStats}
        </Text>
        <Text className="text-caption text-muted">{messages.sampleData}</Text>
      </View>
      <View role="list" className="flex-row flex-wrap overflow-hidden rounded-2xl border border-line bg-panel">
        {sampleStats.map(({ label, value, Icon }, index) => (
          <View key={label} role="listitem" className={`w-1/2 flex-row flex-wrap items-center gap-2 p-3 sm:gap-3 sm:p-4 md:w-1/4 ${index % 2 === 1 ? 'border-l border-line' : ''} ${index >= 2 ? 'border-t border-line md:border-t-0' : ''} ${index === 2 ? 'md:border-l' : ''}`}>
            <View aria-hidden className="h-9 w-9 items-center justify-center rounded-lg bg-accent-panel">
              <Icon color={themeColors[theme].accent} size={17} />
            </View>
            <View className="min-w-0 shrink">
              <Text className="text-value font-bold tabular-nums text-ink">{formatInteger(value)}</Text>
              <Text className="text-caption text-muted">{messages[label]}</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

function ContributionCard() {
  const { messages } = useLocale();
  const copy = useAccountCopy();
  const { theme } = useTheme();

  return (
    <View role="region" aria-labelledby="contribution-title" className="gap-2 rounded-2xl border border-line bg-panel p-4 sm:p-5 md:flex-1">
      <View className="flex-row items-center gap-3">
        <View aria-hidden className="h-9 w-9 items-center justify-center rounded-lg bg-accent-panel">
          <Plus color={themeColors[theme].accent} size={19} />
        </View>
        <Text nativeID="contribution-title" role="heading" aria-level={2} className="min-w-0 shrink text-section-title font-bold text-ink">
          {messages.addSong}
        </Text>
      </View>
      <Text className="text-body text-muted">{copy.submitIntro}</Text>
      <Link href="/dodaj-pjesmu" asChild>
        <Pressable className={`${textAction} -ml-2`}>
          <Text className="text-label font-semibold text-accent">{copy.submit}</Text>
          <ArrowRight aria-hidden color={themeColors[theme].accent} size={16} />
        </Pressable>
      </Link>
    </View>
  );
}

function MobileAppsBanner() {
  const { messages } = useLocale();
  const { theme } = useTheme();

  return (
    <View role="region" aria-labelledby="apps-title" className="gap-2 rounded-2xl border border-line bg-surface p-4 sm:p-5 md:flex-1">
      <View className="flex-row items-center gap-3">
        <View aria-hidden className="h-9 w-9 items-center justify-center rounded-lg bg-panel">
          <Smartphone color={themeColors[theme].accent} size={18} />
        </View>
        <Text nativeID="apps-title" role="heading" aria-level={2} className="min-w-0 shrink text-section-title font-bold text-ink">
          {messages.appsComing}
        </Text>
      </View>
      <Text className="text-body text-muted">{messages.appsDescription}</Text>
      <Text className="text-caption font-semibold text-accent">iOS · Android</Text>
    </View>
  );
}

export default function LandingPage() {
  const { messages } = useLocale();
  return (
    <PublicPage wide expandedFooter>
      <Head>
        <title>{`DinaricChords | ${messages.homeTitle}`}</title>
        <meta name="description" content={messages.homeDescription} />
        <link rel="canonical" href={publicUrl('/')} />
      </Head>

      <View className="gap-6 pb-8 sm:gap-8">
        <LandingHero />
        <CatalogStats />
        <View className="gap-4 md:flex-row">
          <ContributionCard />
          <MobileAppsBanner />
        </View>
      </View>
    </PublicPage>
  );
}
