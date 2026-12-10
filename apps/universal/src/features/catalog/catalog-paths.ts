type SongSlugs = {
  artistSlug: string;
  songSlug: string;
};

export const catalogPath = '/pjesme';
export const searchPath = '/pretraga';

export function liveSongPath(id: string) {
  return { pathname: '/pjesma', params: { id } } as const;
}

export function songPath({ artistSlug, songSlug }: SongSlugs) {
  return `/akordi/${encodeURIComponent(artistSlug)}/${encodeURIComponent(songSlug)}` as const;
}

export function publicUrl(path: string) {
  return new URL(path, process.env.EXPO_PUBLIC_WEB_ORIGIN ?? 'https://dinaricchords.com').href;
}
