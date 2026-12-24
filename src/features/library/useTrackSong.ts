import type { Track } from 'react-native-track-player';
import { useLibrary } from './LibraryContext';
import { findLibrarySong, sampleForUrl } from './libraryData';

// The library song for a track in the player, with its favorite state.
export function useTrackSong(track?: Track) {
  const library = useLibrary();
  const song =
    typeof track?.catalogueId === 'string'
      ? library.songFor({
          id: track.catalogueId,
          title: track.title ?? '',
          storedTitle: track.storedTitle,
          subtitle: track.artist ?? '',
          artwork: track.artwork ? { uri: track.artwork } : undefined,
        })
      : findLibrarySong(sampleForUrl(track?.url)?.id ?? '');
  return {
    song,
    favorite: !!song && library.data.songs.includes(song.id),
    toggle: song ? () => library.toggleSong(song) : undefined,
  };
}
