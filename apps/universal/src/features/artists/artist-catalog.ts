import { listSnapshotSongs } from '../catalog/catalog';
import { artistPath, liveArtistPath } from '../catalog/catalog-paths';

export type PublicArtist = {
  slug: string;
  name: string;
  songCount: number;
};

export type ArtistSong = {
  id?: string;
  artistSlug: string;
  songSlug: string;
  title: string;
  originalKey?: string | null;
};

type SnapshotArtist = PublicArtist & { songs: ArtistSong[] };
const artistsBySlug = new Map<string, SnapshotArtist>();

for (const song of listSnapshotSongs()) {
  const artist = artistsBySlug.get(song.artistSlug);
  if (artist) {
    artist.songs.push(song);
    artist.songCount += 1;
  } else {
    artistsBySlug.set(song.artistSlug, { slug: song.artistSlug, name: song.artist, songCount: 1, songs: [song] });
  }
}

const artists = [...artistsBySlug.values()].sort((first, second) => first.name.localeCompare(second.name, 'bs'));

export function listPublicArtists(): readonly PublicArtist[] {
  return artists;
}

export function findPublicArtist(slug: string): SnapshotArtist | undefined {
  return artistsBySlug.get(slug);
}

export function artistHref(slug: string) {
  return findPublicArtist(slug) ? artistPath(slug) : liveArtistPath(slug);
}
