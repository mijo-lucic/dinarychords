import { getListSongArrangementsUrl, getListSongsUrl } from '../../../packages/api-client/src/catalog.ts';
import { songPath } from '../src/features/catalog/catalog-paths.ts';

const pageSize = 100;
const arrangementBatchSize = 8;
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const guid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function nonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

async function readJson(origin, path) {
  const url = new URL(path, origin);
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(15_000),
  }).catch((cause) => {
    throw new Error(`Unable to reach the Catalog API at ${url}.`, { cause });
  });
  if (!response.ok) throw new Error('Catalog API returned HTTP ' + response.status + ' for ' + path);
  return response.json();
}

async function readSong(origin, song) {
  if (!song || !nonEmptyString(song.id) || !guid.test(song.id)
    || !nonEmptyString(song.artistSlug) || !slug.test(song.artistSlug)
    || !nonEmptyString(song.songSlug) || !slug.test(song.songSlug)
    || !nonEmptyString(song.title) || !nonEmptyString(song.artist)
    || (song.genres !== undefined && (!Array.isArray(song.genres) || !song.genres.every(nonEmptyString)))) {
    throw new Error('Catalog API returned an invalid song.');
  }

  const metadata = {
    id: song.id,
    artistSlug: song.artistSlug,
    songSlug: song.songSlug,
    title: song.title,
    artist: song.artist,
    genres: song.genres ?? [],
  };
  const arrangements = await readJson(origin, getListSongArrangementsUrl(song.id));
  if (!Array.isArray(arrangements)) {
    throw new Error('Catalog API returned an invalid arrangement list for ' + song.id);
  }
  if (arrangements.length === 0) return metadata;

  const arrangement = arrangements[0];
  if (!arrangement || arrangement.songId !== song.id
    || !nonEmptyString(arrangement.originalKey) || !nonEmptyString(arrangement.chordPro)) {
    throw new Error('Catalog API returned an invalid arrangement for ' + song.id);
  }

  return {
    ...metadata,
    originalKey: arrangement.originalKey,
  };
}

export async function fetchCatalogSnapshot(apiUrl) {
  const url = new URL(apiUrl);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password
    || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('Set CATALOG_API_URL to the HTTP or HTTPS origin of the catalog API.');
  }

  const songs = [];
  const paths = new Set();
  for (let page = 1; page !== null;) {
    const result = await readJson(url, getListSongsUrl({ page, pageSize }));
    if (!result || !Array.isArray(result.items) || result.items.length > pageSize
      || (result.nextPage !== null && (result.nextPage !== page + 1 || result.items.length !== pageSize))) {
      throw new Error('Catalog API returned an invalid page of songs.');
    }
    for (let index = 0; index < result.items.length; index += arrangementBatchSize) {
      const batch = result.items.slice(index, index + arrangementBatchSize);
      for (const song of await Promise.all(batch.map((item) => readSong(url, item)))) {
        const path = songPath(song);
        if (paths.has(path)) throw new Error('Catalog API returned a duplicate song path: ' + path);
        paths.add(path);
        songs.push(song);
      }
    }
    page = result.nextPage;
  }
  return songs;
}
