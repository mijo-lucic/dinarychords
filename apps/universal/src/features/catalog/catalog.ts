import snapshot from '@dinaric-chords/catalog-snapshot';

export { catalogPath, publicUrl, songPath } from './catalog-paths';

export type PublicSong = {
  artistSlug: string;
  songSlug: string;
  title: string;
  artist: string;
  originalKey: string;
  chordPro: string;
};

const publicSongs: readonly PublicSong[] = snapshot;

export function listPublicSongs(): readonly PublicSong[] {
  return publicSongs;
}

export function findPublicSong(artistSlug: string, songSlug: string): PublicSong | undefined {
  return publicSongs.find((song) => song.artistSlug === artistSlug && song.songSlug === songSlug);
}
