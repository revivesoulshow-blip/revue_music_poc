import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useActiveTrack, useIsPlaying } from 'react-native-track-player';
import {
  addPlaylistSongs,
  findCatalogueSong,
  findLibrarySongs,
  initialLibrary,
  sampleForUrl,
  type LocalLibrary,
} from './libraryData';
import {
  LibraryContext,
  useLibrary,
  type Collection,
  type LibraryContextValue,
} from './LibraryContext';

const storageKey = 'rsm.library.preview.v1';
function readLibrary(raw: string): LocalLibrary {
  const value = JSON.parse(raw) as Partial<LocalLibrary>;
  if (
    !value ||
    !Array.isArray(value.playlists) ||
    !value.playlists.every(
      item =>
        typeof item?.id === 'string' &&
        typeof item.title === 'string' &&
        Array.isArray(item.songs),
    )
  ) {
    return initialLibrary;
  }
  return {
    songs: Array.isArray(value.songs) ? value.songs : [],
    artists: Array.isArray(value.artists) ? value.artists : [],
    albums: Array.isArray(value.albums) ? value.albums : [],
    saved: Array.isArray(value.saved) ? value.saved : [],
    playlists: value.playlists,
    played: Array.isArray(value.played) ? value.played : [],
  };
}

// The design preview's library: sample content, saved on this device only.
export function LocalLibraryProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState(initialLibrary);
  const [ready, setReady] = useState(false);
  const pending = useRef<((previous: LocalLibrary) => LocalLibrary)[]>([]);
  const hydrated = useRef(false);
  const writes = useRef(Promise.resolve());
  const sequence = useRef(0);

  useEffect(() => {
    let active = true;
    const restore = async () => {
      let previous = initialLibrary;
      try {
        const raw = await AsyncStorage.getItem(storageKey);
        if (raw) previous = readLibrary(raw);
      } catch {
        // Unreadable storage falls back to the preview library.
      }
      if (!active) return;
      hydrated.current = true;
      setData(pending.current.reduce((next, change) => change(next), previous));
      pending.current = [];
      setReady(true);
    };
    restore();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (ready)
      writes.current = writes.current
        .then(() => AsyncStorage.setItem(storageKey, JSON.stringify(data)))
        .catch(() => {});
  }, [data, ready]);

  const update = useCallback(
    (change: (previous: LocalLibrary) => LocalLibrary) => {
      if (hydrated.current) setData(change);
      else pending.current.push(change);
    },
    [],
  );

  const record = useCallback(
    (id: string) => {
      const at = Date.now();
      update(previous => ({
        ...previous,
        played: [
          { id, at },
          ...previous.played.filter(item => item.id !== id),
        ].slice(0, 30),
      }));
    },
    [update],
  );

  function toggle(collection: Collection, id: string) {
    update(previous => ({
      ...previous,
      [collection]: previous[collection].includes(id)
        ? previous[collection].filter(entry => entry !== id)
        : [id, ...previous[collection]],
    }));
  }

  const value: LibraryContextValue = {
    live: false,
    status: ready ? 'ready' : 'loading',
    retry() {},
    refresh() {},
    data,
    ready,
    findSongs: findLibrarySongs,
    loadSongs: async () => {},
    songFor: track => findCatalogueSong(track.title, track.subtitle),
    toggleSong: song => toggle('songs', song.id),
    record,
    toggle,
    async createPlaylist(title) {
      const id = `local-${Date.now()}-${++sequence.current}`;
      update(previous => ({
        ...previous,
        playlists: [{ id, title, songs: [] }, ...previous.playlists],
      }));
      return id;
    },
    async renamePlaylist(playlistId, title) {
      const name = title.trim();
      if (!name) return false;
      update(previous => ({
        ...previous,
        playlists: previous.playlists.map(playlist =>
          playlist.id === playlistId ? { ...playlist, title: name } : playlist,
        ),
      }));
      return true;
    },
    async deletePlaylist(playlistId) {
      update(previous => ({
        ...previous,
        playlists: previous.playlists.filter(
          playlist => playlist.id !== playlistId,
        ),
      }));
      return true;
    },
    async removeSong(playlistId, songId) {
      update(previous => ({
        ...previous,
        playlists: previous.playlists.map(playlist =>
          playlist.id === playlistId
            ? { ...playlist, songs: playlist.songs.filter(id => id !== songId) }
            : playlist,
        ),
      }));
      return true;
    },
    async addSongs(playlistIds, songIds) {
      const targets = new Set(playlistIds);
      update(previous => ({
        ...previous,
        playlists: previous.playlists.map(playlist =>
          targets.has(playlist.id)
            ? addPlaylistSongs(playlist, songIds)
            : playlist,
        ),
      }));
      return true;
    },
  };

  return (
    <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>
  );
}

export function LibrarySampleObserver() {
  const track = useActiveTrack();
  const { playing } = useIsPlaying();
  const { record } = useLibrary();
  const sampleId = sampleForUrl(track?.url)?.id;
  useEffect(() => {
    if (playing && sampleId) record(sampleId);
  }, [playing, record, sampleId]);
  return null;
}
