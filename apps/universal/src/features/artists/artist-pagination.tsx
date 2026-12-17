import { Text, View } from 'react-native';

import { useLocale } from '../../localization/locale-provider';
import { AccountButton } from '../account/account-ui';

export function ArtistPagination({ page, nextPage, onChange }: {
  page: number;
  nextPage: number | null;
  onChange: (page: number) => void;
}) {
  const { messages, formatInteger } = useLocale();

  if (page === 1 && nextPage === null) return null;

  return (
    <View role="navigation" aria-label={messages.resultPages} className="flex-row flex-wrap items-center gap-3">
      {page > 1 && <AccountButton label={messages.previousPage} onPress={() => onChange(page - 1)} />}
      <Text className="text-caption text-muted">{messages.pageNumber(formatInteger(page))}</Text>
      {nextPage !== null && <AccountButton label={messages.nextPage} onPress={() => onChange(nextPage)} />}
    </View>
  );
}
