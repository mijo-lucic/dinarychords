import snapshot from '@dinaric-chords/catalog-snapshot';

export { catalogPath, publicUrl, songPath } from './catalog-paths';

type SongMetadata = {
  id?: string;
  artistSlug: string;
  songSlug: string;
  title: string;
  artist: string;
  genres?: readonly string[];
};

export type PublicSong = SongMetadata & {
  originalKey: string;
  chordPro: string;
};

type SnapshotSong = SongMetadata & { originalKey?: string; chordPro?: string };
const catalogSongs: readonly SnapshotSong[] = snapshot;
const demoSongs = catalogSongs.filter((song): song is PublicSong => song.chordPro !== undefined && song.originalKey !== undefined);

export const hasDemoCatalog = catalogSongs.some((song) => song.id === undefined);

export function listSnapshotSongs(): readonly SnapshotSong[] {
  return catalogSongs;
}

export function listDemoSongs(): readonly PublicSong[] {
  return demoSongs;
}

export function findSnapshotSong(artistSlug: string, songSlug: string): SnapshotSong | undefined {
  return catalogSongs.find((song) => song.artistSlug === artistSlug && song.songSlug === songSlug);
}
