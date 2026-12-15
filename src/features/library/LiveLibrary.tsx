import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { useCatalogSource } from '../../catalog/CatalogProvider';
import { useToast } from '../../components/Toast';
import { onPlayRecorded } from '../../data/memberLibrary';
import { LibraryContext, type LibraryContextValue } from './LibraryContext';
import { coverToSong, createLiveLibrary } from './liveLibraryStore';

// The signed-in member's library. Give it a key per member, so one member's
// library can never show for another.
export function LiveLibraryProvider({ children }: { children: ReactNode }) {
  const source = useCatalogSource();
  const toast = useToast();
  const toastRef = useRef(toast);
  toastRef.current = toast;
  const sourceRef = useRef(source);
  sourceRef.current = source;
  const [store] = useState(() =>
    createLiveLibrary({
      tracks: ids => sourceRef.current.tracks(ids),
      onError: message => toastRef.current.show(message),
    }),
  );
  const state = useSyncExternalStore(store.subscribe, store.getState);

  useEffect(() => {
    store.load();
    return onPlayRecorded(store.played);
  }, [store]);

  const value = useMemo<LibraryContextValue>(
    () => ({
      live: true,
      status: state.status,
      ready: state.status === 'ready',
      data: state.data,
      findSongs: state.findSongs,
      retry: store.load,
      refresh: store.refresh,
      loadSongs: store.loadSongs,
      songFor: coverToSong,
      toggleSong: store.toggleSong,
      // Only songs can be favorites, and those go through toggleSong.
      toggle() {},
      createPlaylist: store.createPlaylist,
      renamePlaylist: store.renamePlaylist,
      deletePlaylist: store.deletePlaylist,
      removeSong: store.removeSong,
      addSongs: store.addSongs,
      // The player records live plays itself, so they count in the background.
      record() {},
    }),
    [state, store],
  );

  return (
    <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>
  );
}
