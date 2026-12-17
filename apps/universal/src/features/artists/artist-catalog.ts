import { listPublicSongs, type PublicSong } from '../catalog/catalog';

export type PublicArtist = {
  slug: string;
  name: string;
  songs: readonly PublicSong[];
};

const artistsBySlug = new Map<string, PublicArtist & { songs: PublicSong[] }>();

for (const song of listPublicSongs()) {
  const artist = artistsBySlug.get(song.artistSlug);
  if (artist) {
    artist.songs.push(song);
  } else {
    artistsBySlug.set(song.artistSlug, { slug: song.artistSlug, name: song.artist, songs: [song] });
  }
}

const artists = [...artistsBySlug.values()].sort((first, second) => first.name.localeCompare(second.name, 'bs'));

export function listPublicArtists(): readonly PublicArtist[] {
  return artists;
}

export function findPublicArtist(slug: string): PublicArtist | undefined {
  return artistsBySlug.get(slug);
}
