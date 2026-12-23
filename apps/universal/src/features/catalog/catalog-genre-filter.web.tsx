import { useEffect, useMemo, useState } from 'react';

import { listSongGenres } from '../../../../../packages/api-client/src/catalog';
import { useLocale } from '../../localization/locale-provider';
import { listSnapshotSongs } from './catalog';

const snapshotGenres = listSnapshotSongs().flatMap((song) => song.genres ?? []);

async function loadGenres(signal: AbortSignal) {
  const genres: string[] = [];
  for (let page: number | null = 1; page !== null;) {
    const response = await listSongGenres({ page }, { signal, credentials: 'omit', cache: 'no-store' });
    if (response.status !== 200 || signal.aborted) return;
    genres.push(...response.data.items);
    const next = response.data.nextPage;
    if (next !== null && next !== page + 1) return;
    page = next;
  }
  return genres;
}

export function CatalogGenreFilter({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { locale, messages } = useLocale();
  const [liveGenres, setLiveGenres] = useState<string[]>();

  useEffect(() => {
    const controller = new AbortController();
    void loadGenres(controller.signal).then((genres) => {
      if (genres && !controller.signal.aborted) setLiveGenres(genres);
    }).catch(() => {
      // Keep the snapshot options if the catalog API is unavailable.
    });
    return () => controller.abort();
  }, []);

  const options = useMemo(() => {
    const labels = new Map<string, string>();
    for (const label of liveGenres ?? snapshotGenres) {
      const key = label.toLowerCase();
      if (!labels.has(key)) labels.set(key, label);
    }
    return [...labels.values()].sort((a, b) => a.localeCompare(b, locale));
  }, [liveGenres, locale]);
  const selected = options.find((label) => label.toLowerCase() === value.toLowerCase());

  return (
    <label className="flex min-w-0 flex-col gap-2 sm:flex-1">
      <span className="text-label font-semibold text-ink">{messages.catalogGenre}</span>
      <select value={selected ?? value} onChange={(event) => onChange(event.target.value)}
        disabled={options.length === 0 && !value}
        className="min-h-11 w-full rounded-lg border border-edge bg-panel px-3 text-field text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-50">
        <option value="">{messages.catalogAllGenres}</option>
        {value && !selected && <option value={value} disabled hidden>{value}</option>}
        {options.map((genre) => <option key={genre} value={genre}>{genre}</option>)}
      </select>
    </label>
  );
}
