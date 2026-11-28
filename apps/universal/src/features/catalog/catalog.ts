type SongSlugs = {
  artistSlug: string;
  songSlug: string;
};

type SongSummary = SongSlugs & {
  title: string;
  artist: string;
  originalKey: string;
};

export type PublicSong = SongSummary & { chordPro: string };

export const catalogPath = '/pjesme';

export function songPath({ artistSlug, songSlug }: SongSlugs) {
  return `/akordi/${encodeURIComponent(artistSlug)}/${encodeURIComponent(songSlug)}` as const;
}

export function publicUrl(path: string) {
  return `https://dinaricchords.com${path}`;
}

function fixtureSong(summary: SongSummary, arrangement: string): PublicSong {
  const { title, artist, originalKey } = summary;
  return {
    ...summary,
    chordPro: `{title: ${title}}\n{artist: ${artist}}\n{key: ${originalKey}}\n\n${arrangement}`,
  };
}

export const featuredSong = fixtureSong({
  artistSlug: 'tihi-peron',
  songSlug: 'kad-se-upale-fenjeri',
  title: 'Kad se upale fenjeri',
  artist: 'Tihi Peron',
  originalKey: 'Am',
}, `{start_of_verse}
[Am]Kad se upale [F]fenjeri,
[C]grad uspori, [G]utihne.
[Am]Tvoj se korak [F]ulicom
[C]vrati kao [G]poznat stih.
{end_of_verse}

{start_of_chorus}
[F]Ostani još [C]malo tu,
[G]dok se jutro [Am]ne probudi.
[F]Neka svjetla [C]čuvaju
[G]ono što smo [Am]prešutjeli.
{end_of_chorus}`);

// This source feeds the public app, static routes, and sitemap.
const publicSongs: readonly PublicSong[] = [
  featuredSong,
  fixtureSong({
    artistSlug: 'tihi-peron',
    songSlug: 'iza-stare-stanice',
    title: 'Iza stare stanice',
    artist: 'Tihi Peron',
    originalKey: 'C',
  }, `{start_of_verse}
[C]Iza stare [G]stanice
[Am]čuvam kartu [F]bez adrese.
[C]Kroz prozor se [G]dan prelije,
[Am]nebo tiho [F]boju skine.
{end_of_verse}

{start_of_chorus}
[F]Kad se svjetla [C/E]ugase,
[G]pruga i dalje [Am]pamti nas.
[F]Neka jutro [C]donese
[G]jedan novi [C]polazak.
{end_of_chorus}`),
  fixtureSong({
    artistSlug: 'sjeverni-vjetar',
    songSlug: 'trag-na-obali',
    title: 'Trag na obali',
    artist: 'Sjeverni Vjetar',
    originalKey: 'Dm',
  }, `{start_of_verse}
[Dm]Na mokrom kamenu [Bb]ostade trag,
[F]jedan ga talas [C]ponese niz žal.
[Dm]Pod brodskim svjetlom [Bb]savija se noć,
[F]more mi kaže da [C]mogu poć'.
{end_of_verse}

{start_of_chorus}
[Bb]Ostavi korak [F]pored mog,
[C]dok vjetar mijenja [Dm]smjer.
[Bb]Neka ga čuva [F]tiha plima,
[C]trag kojim more [Dm]diše.
{end_of_chorus}`),
];

export function listPublicSongs(): readonly PublicSong[] {
  return publicSongs;
}

export function findPublicSong(artistSlug: string, songSlug: string): PublicSong | undefined {
  return publicSongs.find((song) => song.artistSlug === artistSlug && song.songSlug === songSlug);
}
