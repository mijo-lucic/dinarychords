import { Link } from 'expo-router';
import Head from 'expo-router/head';
import ArrowRight from 'lucide-react-native/icons/arrow-right';
import Guitar from 'lucide-react-native/icons/guitar';
import ListMusic from 'lucide-react-native/icons/list-music';
import Music from 'lucide-react-native/icons/music';
import Plus from 'lucide-react-native/icons/plus';
import Search from 'lucide-react-native/icons/search';
import Smartphone from 'lucide-react-native/icons/smartphone';
import Users from 'lucide-react-native/icons/users';
import { Image, Pressable, Text, View } from 'react-native';

import { PublicPage } from '../../components/public-page';
import { useLocale } from '../../localization/locale-provider';
import { catalogPath, publicUrl, searchPath } from '../catalog/catalog-paths';

const heroImage = require('../../../assets/acoustic-hero.jpg');
const registrationPath = '/Identity/Account/Register';
const identityOrigin = process.env.EXPO_PUBLIC_IDENTITY_ORIGIN;
const registrationUrl = identityOrigin ? new URL(registrationPath, identityOrigin).href : publicUrl(registrationPath);
const sampleStats = [
  { label: 'songCount', value: 1240, Icon: Music },
  { label: 'artistCount', value: 310, Icon: Guitar },
  { label: 'arrangementCount', value: 1580, Icon: ListMusic },
  { label: 'contributorCount', value: 86, Icon: Users },
] as const;

const button = 'min-h-[52px] flex-row items-center justify-center gap-2 rounded-xl px-4 sm:gap-3 sm:px-5 web:focus-visible:outline web:focus-visible:outline-2 web:focus-visible:outline-offset-4';
const panel = 'border border-[#ded4c6] bg-panel dark:border-[#344451]';

function LandingHero() {
  const { messages } = useLocale();
  return (
    <View className="relative overflow-hidden rounded-[24px] bg-[#100c09] sm:min-h-[440px] sm:justify-center sm:rounded-[28px]">
      <View
        aria-hidden
        pointerEvents="none"
        className="absolute inset-x-0 top-0 h-[188px] overflow-hidden sm:bottom-0 sm:h-auto"
      >
        <Image source={heroImage} defaultSource={heroImage} resizeMode="cover" style={{ width: '100%', height: '100%' }} />
        <View className="absolute inset-x-0 bottom-0 h-14 web:bg-gradient-to-t web:from-[#100c09] web:to-transparent sm:top-0 sm:h-auto sm:bg-black/20 web:sm:bg-gradient-to-r web:sm:via-[#100c09]/65" />
      </View>
      <View className="mt-[168px] gap-5 px-6 pb-8 pt-5 sm:mt-0 sm:px-10 sm:py-14 lg:px-14">
        <View className="flex-row items-center gap-3">
          <View aria-hidden className="h-0.5 w-6 rounded-full bg-[#ffbd72]" />
          <Text className="text-xs font-bold uppercase tracking-[2px] text-[#ffca89]">{messages.lyricsAndChords}</Text>
        </View>
        <Text role="heading" aria-level={1} className="text-[38px] font-bold leading-[42px] tracking-[-1.5px] text-[#fff9ee] sm:text-[52px] sm:leading-[54px] sm:tracking-[-2.5px] lg:text-[68px] lg:leading-[69px] lg:tracking-[-3.5px]">
          {messages.findSong}{"\n"}<Text className="text-[#ffbd72]">{messages.startPlaying}</Text>
        </Text>
        <Text className="max-w-[340px] text-base leading-6 text-[#efdfd0] sm:text-lg sm:leading-7">{messages.homeDescription}</Text>
        <View className="mt-1 flex-row flex-wrap gap-3">
          <Link href={catalogPath} asChild>
            <Pressable className={`${button} bg-[#ffbd72] active:bg-[#ffac54] web:outline-[#ffbd72] web:hover:bg-[#ffd094]`}>
              <Text className="text-sm font-bold text-[#28170b] sm:text-base">{messages.catalog}</Text>
              <ArrowRight aria-hidden color="#28170b" size={18} />
            </Pressable>
          </Link>
          <Link href={searchPath} asChild>
            <Pressable className={`${button} border border-[#987a62] bg-[#20150f] active:bg-[#41291a] web:outline-[#ffbd72] web:hover:border-[#ffbd72]`}>
              <Search aria-hidden color="#ffbd72" size={18} />
              <Text className="text-sm font-semibold text-[#fff9ee] sm:text-base">{messages.search}</Text>
            </Pressable>
          </Link>
        </View>
      </View>
    </View>
  );
}

function CatalogStats() {
  const { messages, formatInteger } = useLocale();
  return (
    <View role="region" aria-labelledby="catalog-stats" className="mt-9 gap-4 sm:mt-11">
      <View className="flex-row flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <Text nativeID="catalog-stats" role="heading" aria-level={2} className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          {messages.catalogStats}
        </Text>
        <Text className="text-sm text-muted">{messages.sampleData}</Text>
      </View>
      <View role="list" className="flex-row flex-wrap gap-3 md:flex-nowrap md:gap-4">
        {sampleStats.map(({ label, value, Icon }) => (
          <View key={label} role="listitem" className={`${panel} min-w-[42%] flex-1 gap-3 rounded-2xl p-4 sm:gap-4 sm:p-5 md:min-w-0`}>
            <View aria-hidden className="h-10 w-10 items-center justify-center rounded-xl bg-accent-panel">
              <Icon color="#b4682c" size={19} strokeWidth={2.2} />
            </View>
            <View className="gap-0.5">
              <Text className="text-[28px] font-bold leading-8 tracking-tight text-ink sm:text-[34px] sm:leading-9">{formatInteger(value)}</Text>
              <Text className="text-sm font-medium text-muted sm:text-base">{messages[label]}</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

function ContributionCard() {
  const { messages } = useLocale();
  return (
    <View role="region" aria-labelledby="contribution-title" className={`${panel} gap-4 rounded-[22px] p-6 sm:p-8 lg:flex-1`}>
      <View aria-hidden className="h-11 w-11 items-center justify-center rounded-xl bg-accent-panel">
        <Plus color="#b4682c" size={23} strokeWidth={2.2} />
      </View>
      <View className="gap-2">
        <Text nativeID="contribution-title" role="heading" aria-level={2} className="text-[29px] font-bold leading-[33px] tracking-tight text-ink">
          {messages.addSong}
        </Text>
        <Text className="max-w-[370px] text-base leading-6 text-muted">
          {messages.contributeDescription}
        </Text>
      </View>
      <Link href={registrationUrl} asChild>
        <Pressable className={`${button} mt-1 self-start bg-[#803d16] active:bg-[#703413] web:outline-accent web:hover:bg-[#68300f]`}>
          <Text className="text-base font-bold text-white">{messages.createAccount}</Text>
          <ArrowRight aria-hidden color="#ffffff" size={18} />
        </Pressable>
      </Link>
    </View>
  );
}

function PhonePreview() {
  return (
    <View aria-hidden pointerEvents="none" className="absolute -bottom-[42px] -right-[36px] hidden w-[163px] rotate-[10deg] gap-3 rounded-[25px] border-2 border-[#8b7258] bg-[#10100f] p-3 sm:flex lg:right-6 lg:w-[173px]">
      <View className="h-1 w-10 self-center rounded-full bg-[#67605a]" />
      <View className="gap-3 rounded-[14px] border border-[#493a2f] bg-[#26221e] p-3 pb-8">
        <Text className="text-[10px] font-bold text-[#efc18b]">DinaricChords</Text>
        <Text className="text-[15px] font-bold leading-[18px] text-[#fff9ee]">Kad se upale fenjeri</Text>
        <View className="flex-row gap-1.5">
          {['Am', 'F', 'C'].map((chord) => (
            <Text key={chord} className="rounded bg-[#433326] px-1.5 py-1 font-mono text-[11px] font-bold text-[#ffd39d]">{chord}</Text>
          ))}
        </View>
        <View className="gap-2">
          <View className="h-1.5 w-full rounded-full bg-[#62574c]" />
          <View className="h-1.5 w-3/4 rounded-full bg-[#62574c]" />
          <View className="h-1.5 w-5/6 rounded-full bg-[#62574c]" />
        </View>
      </View>
    </View>
  );
}

function MobileAppsBanner() {
  const { messages } = useLocale();
  return (
    <View role="region" aria-labelledby="apps-title" className="relative overflow-hidden rounded-[22px] bg-[#211b17] lg:flex-[1.25]">
      <View aria-hidden className="absolute -bottom-40 -right-20 hidden h-[380px] w-[380px] rounded-full border border-[#60442e] sm:flex" />
      <View aria-hidden className="absolute -bottom-36 -right-16 hidden h-[320px] w-[320px] rounded-full border border-[#60442e] sm:flex" />
      <View className="gap-4 p-6 sm:py-8 sm:pl-8 sm:pr-[148px] lg:pr-[190px]">
        <View className="flex-row items-center gap-3">
          <View aria-hidden className="h-11 w-11 items-center justify-center rounded-xl bg-[#433125]">
            <Smartphone color="#ffbd72" size={21} />
          </View>
          <Text className="text-xs font-bold uppercase tracking-[1.5px] text-[#ffca89]">{messages.appsComing}</Text>
        </View>
        <View className="gap-2">
          <Text nativeID="apps-title" role="heading" aria-level={2} className="text-[29px] font-bold leading-[33px] tracking-tight text-[#fff9ee]">
            {messages.playAdFree}
          </Text>
          <Text className="max-w-[360px] text-base leading-6 text-[#edddce]">
            {messages.appsDescription}
          </Text>
        </View>
        <View className="mt-1 flex-row flex-wrap gap-2">
          <Text className="rounded-md border border-[#795c46] px-2.5 py-1 text-xs font-semibold text-[#fff1de]">iOS</Text>
          <Text className="rounded-md border border-[#795c46] px-2.5 py-1 text-xs font-semibold text-[#fff1de]">Android</Text>
        </View>
      </View>
      <PhonePreview />
    </View>
  );
}

export default function LandingPage() {
  const { messages } = useLocale();
  return (
    <PublicPage wide>
      <Head>
        <title>{`DinaricChords | ${messages.homeTitle}`}</title>
        <meta name="description" content={messages.homeDescription} />
        <link rel="canonical" href={publicUrl('/')} />
      </Head>

      <LandingHero />
      <CatalogStats />
      <View className="mb-12 mt-7 gap-4 lg:flex-row">
        <ContributionCard />
        <MobileAppsBanner />
      </View>
    </PublicPage>
  );
}
