type SongSlugs = {
  artistSlug: string;
  songSlug: string;
};

export const catalogPath = '/pjesme';

export function songPath({ artistSlug, songSlug }: SongSlugs) {
  return `/akordi/${encodeURIComponent(artistSlug)}/${encodeURIComponent(songSlug)}` as const;
}

export function publicUrl(path: string) {
  return `https://dinaricchords.com${path}`;
}
