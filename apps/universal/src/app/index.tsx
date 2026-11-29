import { findPublicSong, listPublicSongs } from '../features/catalog/catalog';
import CatalogPage from '../features/catalog/catalog-page';
import { SongPage } from '../features/catalog/song-page';

export default function HomePage() {
  const featuredSong = findPublicSong('tihi-peron', 'kad-se-upale-fenjeri') ?? listPublicSongs()[0];
  return featuredSong ? <SongPage song={featuredSong} /> : <CatalogPage />;
}
