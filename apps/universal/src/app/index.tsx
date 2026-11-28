import { featuredSong } from '../features/catalog/catalog';
import { SongPage } from '../features/catalog/song-page';

export default function HomePage() {
  return <SongPage song={featuredSong} />;
}
