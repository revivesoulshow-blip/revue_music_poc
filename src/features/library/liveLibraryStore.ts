import type { TrackCover } from '../../catalog/catalogTypes';
import { artworkFrom, titlesOf } from '../../catalog/base44Mapping';
import * as server from '../../data/memberLibrary';
import type { MemberTrack } from '../../data/memberLibrary';
import type { LibrarySong, LocalLibrary } from './libraryData';

// The signed-in member's library. Changes show at once and are sent in order;
// what is on screen is always the server's copy plus the changes still on
// their way, so a failed change simply drops out again.

export type LiveLibraryState = {
  status: 'loading' | 'ready' | 'error';
  data: LocalLibrary;
  findSongs: (ids: string[]) => LibrarySong[];
};

type Change = (data: LocalLibrary) => LocalLibrary;

const REFRESH_AFTER_MS = 30_000;
const COVER_TRACKS = 4;

const empty: LocalLibrary = {
  songs: [],
  artists: [],
  albums: [],
  saved: [],
  playlists: [],
  played: [],
};

const toSong = (track: MemberTrack): LibrarySong => ({
  id: track.id,
  ...titlesOf(track.title),
  artist: track.artist,
  artwork: artworkFrom(track.artworkUrl),
});

export const coverToSong = (cover: {
  id?: string;
  title: string;
  storedTitle?: string;
  subtitle: string;
  artwork?: TrackCover['artwork'];
}): LibrarySong | undefined =>
  cover.id
    ? {
        id: cover.id,
        title: cover.title,
        ...(cover.storedTitle ? { storedTitle: cover.storedTitle } : {}),
        artist: cover.subtitle,
        artwork: cover.artwork ?? artworkFrom(),
      }
    : undefined;

function toMemberTrack(song: LibrarySong): MemberTrack {
  const { artwork } = song;
  const uri =
    typeof artwork === 'object' && 'uri' in artwork ? artwork.uri : undefined;
  return {
    id: song.id,
    title: song.storedTitle ?? song.title,
    artist: song.artist,
    artworkUrl: uri && /^https?:/i.test(uri) ? uri : undefined,
  };
}

export function createLiveLibrary({
  tracks,
  onError,
}: {
  tracks: (ids: string[]) => Promise<TrackCover[]>;
  onError: (message: string) => void;
}) {
  const listeners = new Set<() => void>();
  const songs = new Map<string, LibrarySong>();
  // Track lookups made or under way. A track that is gone is not asked again.
  const lookups = new Map<string, Promise<void>>();
  const queues = new Map<string, Promise<unknown>>();
  let pending: Change[] = [];
  let saved = empty;
  let status: LiveLibraryState['status'] = 'loading';
  let loading: Promise<void> | undefined;
  let loadedAt = 0;
  // Counts confirmed changes, so a reload that started before one is ignored.
  let revision = 0;
  let state = snapshot();

  function snapshot(): LiveLibraryState {
    return {
      status,
      data: pending.reduce((data, change) => change(data), saved),
      findSongs: ids =>
        ids.flatMap(id => {
          const song = songs.get(id);
          return song ? [song] : [];
        }),
    };
  }

  function publish() {
    state = snapshot();
    listeners.forEach(listener => listener());
  }

  function confirm(change: Change) {
    saved = change(saved);
    revision += 1;
  }

  // Runs changes to the same item one after another.
  function inOrder<T>(key: string, job: () => Promise<T>): Promise<T> {
    const result = (queues.get(key) ?? Promise.resolve()).then(job, job);
    queues.set(key, result);
    result
      .catch(() => {})
      .then(() => {
        if (queues.get(key) === result) queues.delete(key);
      });
    return result;
  }

  async function send(
    key: string,
    change: Change,
    job: () => Promise<Change | void>,
    failure: string,
  ) {
    pending = [...pending, change];
    publish();
    try {
      confirm((await inOrder(key, job)) ?? change);
      return true;
    } catch {
      onError(failure);
      return false;
    } finally {
      pending = pending.filter(item => item !== change);
      publish();
    }
  }

  function loadSongs(ids: string[]): Promise<void> {
    const missing = [...new Set(ids)].filter(
      id => !songs.has(id) && !lookups.has(id),
    );
    if (missing.length) {
      const lookup = tracks(missing).then(
        found => {
          for (const cover of found) {
            const song = coverToSong(cover);
            if (song) songs.set(song.id, song);
          }
          publish();
        },
        error => {
          missing.forEach(id => lookups.delete(id));
          throw error;
        },
      );
      missing.forEach(id => lookups.set(id, lookup));
    }
    return Promise.all(ids.map(id => lookups.get(id))).then(() => {});
  }

  const loadCovers = () =>
    loadSongs(
      state.data.playlists.flatMap(item => item.songs.slice(0, COVER_TRACKS)),
    ).catch(() => {});

  async function fetchAll() {
    const started = revision;
    try {
      const [likes, playlists, plays] = await Promise.all([
        server.listLikes(),
        server.listPlaylists(),
        server.listHistory(),
      ]);
      if (started !== revision && status === 'ready') return;
      for (const track of [...plays.map(play => play.track), ...likes])
        if (!songs.has(track.id)) songs.set(track.id, toSong(track));
      saved = {
        ...empty,
        songs: likes.map(track => track.id),
        playlists: playlists.map(item => ({
          id: item.id,
          title: item.title,
          songs: item.trackIds,
          shared: item.shared,
          isPrivate: item.isPrivate,
        })),
        played: plays.map(play => ({ id: play.track.id, at: play.at })),
      };
      status = 'ready';
      loadedAt = Date.now();
    } catch {
      // Keep showing a library that has already loaded.
      if (status !== 'ready') status = 'error';
    }
    publish();
    loadCovers();
  }

  function load() {
    if (!loading) {
      if (status === 'error') {
        status = 'loading';
        publish();
      }
      loading = fetchAll().finally(() => {
        loading = undefined;
      });
    }
    return loading;
  }

  // Changes need the loaded library: without it the app cannot tell whether a
  // tap on a heart means add or remove.
  function isReady() {
    if (status === 'ready') return true;
    onError('Your library hasn’t loaded yet. Try again in a moment.');
    load();
    return false;
  }

  const changePlaylist =
    (
      id: string,
      change: (
        playlist: LocalLibrary['playlists'][number],
      ) => LocalLibrary['playlists'][number],
    ): Change =>
    data => ({
      ...data,
      playlists: data.playlists.map(item =>
        item.id === id ? change(item) : item,
      ),
    });

  function changeTracks(
    id: string,
    change: (trackIds: string[]) => string[],
    failure: string,
  ) {
    return send(
      id,
      changePlaylist(id, item => ({ ...item, songs: change(item.songs) })),
      async () => {
        const trackIds = await server.changePlaylistTracks(id, change);
        return changePlaylist(id, item => ({ ...item, songs: trackIds }));
      },
      failure,
    );
  }

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    load,
    // Picks up changes made on the website.
    async refresh() {
      if (status === 'ready' && Date.now() - loadedAt < REFRESH_AFTER_MS)
        return;
      await load();
    },
    loadSongs,

    async toggleSong(song: LibrarySong) {
      if (!isReady()) return false;
      const liked = !state.data.songs.includes(song.id);
      if (!songs.has(song.id)) songs.set(song.id, song);
      return send(
        `like/${song.id}`,
        data => ({
          ...data,
          songs: [
            ...(liked ? [song.id] : []),
            ...data.songs.filter(id => id !== song.id),
          ],
        }),
        async () => {
          if (liked) await server.likeTrack(toMemberTrack(song));
          else await server.unlikeTrack(song.id);
        },
        liked
          ? `Couldn’t add “${song.title}” to Favorites. Try again.`
          : `Couldn’t remove “${song.title}” from Favorites. Try again.`,
      );
    },

    async createPlaylist(title: string) {
      if (!isReady()) return undefined;
      try {
        const created = await server.createPlaylist(title);
        confirm(data => ({
          ...data,
          playlists: [
            {
              id: created.id,
              title,
              songs: [],
              shared: false,
              isPrivate: true,
            },
            ...data.playlists,
          ],
        }));
        publish();
        return created.id;
      } catch {
        onError('Couldn’t create the playlist. Try again.');
        return undefined;
      }
    },

    renamePlaylist: (id: string, title: string) =>
      send(
        id,
        changePlaylist(id, item => ({ ...item, title })),
        async () => {
          await server.renamePlaylist(id, title);
        },
        'Couldn’t rename the playlist. Try again.',
      ),

    deletePlaylist: (id: string) =>
      send(
        id,
        data => ({
          ...data,
          playlists: data.playlists.filter(item => item.id !== id),
        }),
        () => server.deletePlaylist(id),
        'Couldn’t delete the playlist. Try again.',
      ),

    removeSong: (id: string, songId: string) =>
      changeTracks(
        id,
        trackIds => trackIds.filter(trackId => trackId !== songId),
        'Couldn’t remove the song. Try again.',
      ),

    async addSongs(playlistIds: string[], songIds: string[]) {
      if (!isReady()) return false;
      loadSongs(songIds).catch(() => {});
      const results = await Promise.all(
        playlistIds.map(id =>
          changeTracks(
            id,
            trackIds => [...new Set([...trackIds, ...songIds])],
            'Couldn’t add to the playlist. Try again.',
          ),
        ),
      );
      return results.every(Boolean);
    },

    // A play that has just started. The player has already sent it.
    played({ track, at }: server.MemberPlay) {
      if (!songs.has(track.id)) songs.set(track.id, toSong(track));
      confirm(data => ({
        ...data,
        played: [
          { id: track.id, at },
          ...data.played.filter(item => item.id !== track.id),
        ],
      }));
      publish();
    },
  };
}
