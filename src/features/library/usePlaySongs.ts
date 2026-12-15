import { useToast } from '../../components/Toast';
import { usePlayCatalogue } from '../player/CataloguePlayback';
import { useLibrary } from './LibraryContext';
import type { LibrarySong } from './libraryData';
import { playLibrarySongs } from './libraryPlayback';

type Options = { from?: LibrarySong; shuffle?: boolean };

// Plays a list of library songs, starting at `from` when one was tapped. The
// preview library can only play its sample tracks.
export function usePlaySongs() {
  const { live } = useLibrary();
  const catalogue = usePlayCatalogue();
  const toast = useToast();
  return (songs: LibrarySong[], { from, shuffle }: Options = {}) => {
    if (live)
      catalogue.songs(
        songs.map(song => song.id),
        { startId: from?.id, shuffle },
      );
    else if (from ? from.sample : songs.some(song => song.sample))
      playLibrarySongs(from ? [from] : songs, shuffle);
    else toast.defer('Catalogue playback');
  };
}
