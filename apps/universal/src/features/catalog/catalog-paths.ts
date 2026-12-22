type SongSlugs = {
  artistSlug: string;
  songSlug: string;
};

export const catalogPath = '/pjesme';
export const artistsPath = '/izvodjaci';
export const searchPath = '/pretraga';

export function artistPath(artistSlug: string) {
  return `${artistsPath}/${encodeURIComponent(artistSlug)}` as const;
}

export function liveArtistPath(slug: string) {
  return { pathname: '/izvodjac', params: { slug } } as const;
}

export function liveSongPath(id: string) {
  return { pathname: '/pjesma', params: { id } } as const;
}

export function songDraftPath(id: string) {
  return { pathname: '/dodaj-pjesmu', params: { draft: id } } as const;
}

export function songPath({ artistSlug, songSlug }: SongSlugs) {
  return `/akordi/${encodeURIComponent(artistSlug)}/${encodeURIComponent(songSlug)}` as const;
}

export function publicUrl(path: string) {
  const origin = process.env.EXPO_PUBLIC_WEB_ORIGIN;
  if (!origin && typeof __DEV__ !== 'undefined' && __DEV__) return path;
  return new URL(path, origin ?? 'https://dinaricchords.com').href;
}
