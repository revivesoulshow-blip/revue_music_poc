import { createContext, useContext } from 'react';
import type { Cover } from '../../catalog/catalogTypes';
import type { LibrarySong, LocalLibrary } from './libraryData';

export type Collection = 'songs' | 'artists' | 'albums' | 'saved';

// What the screens use, whether the library is the signed-in member's
// (LiveLibrary) or the design preview's on this device (LocalLibrary).
// Changes resolve to false when they could not be made; the library has then
// already told the member.
export type LibraryContextValue = {
  // The live library holds songs, playlists and history. Album and artist
  // favorites and saved albums exist only in the preview (handoff 05, B2).
  live: boolean;
  status: 'loading' | 'ready' | 'error';
  retry: () => void;
  // Picks up changes made elsewhere, such as on the website.
  refresh: () => void;
  data: LocalLibrary;
  ready: boolean;
  findSongs: (ids: string[]) => LibrarySong[];
  // Fetches the details of songs that findSongs does not know yet.
  loadSongs: (ids: string[]) => Promise<void>;
  // The library's version of a catalogue track, if it can be saved.
  songFor: (
    track: Pick<Cover, 'id' | 'title' | 'subtitle'> & Partial<Cover>,
  ) => LibrarySong | undefined;
  toggleSong: (song: LibrarySong) => void;
  toggle: (collection: Collection, id: string) => void;
  createPlaylist: (title: string) => Promise<string | undefined>;
  renamePlaylist: (playlistId: string, title: string) => Promise<boolean>;
  deletePlaylist: (playlistId: string) => Promise<boolean>;
  removeSong: (playlistId: string, songId: string) => Promise<boolean>;
  addSongs: (playlistIds: string[], songIds: string[]) => Promise<boolean>;
  record: (id: string) => void;
};

export const LibraryContext = createContext<LibraryContextValue | null>(null);

export function useLibrary() {
  const value = useContext(LibraryContext);
  if (!value)
    throw new Error('A library provider is required for the browse screens.');
  return value;
}
