import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { CatalogProvider } from '../src/catalog/CatalogProvider';
import type { CatalogSource } from '../src/catalog/catalogTypes';
import { previewCatalogSource } from '../src/catalog/previewSource';
import { ToastProvider } from '../src/components/Toast';
import { signInBase44, signOutBase44 } from '../src/data/base44Source';
import { parseServerDate, recordPlay } from '../src/data/memberLibrary';
import { LiveLibraryProvider } from '../src/features/library/LiveLibrary';
import {
  createLiveLibrary,
  coverToSong,
} from '../src/features/library/liveLibraryStore';
import { CatalogDetailScreen } from '../src/features/catalogDetails/presentation/CatalogDetailScreen';
import { LibraryScreen } from '../src/features/library/presentation/LibraryScreen';

jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
const mockPlaySongs = jest.fn();
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest'),
);
jest.mock('../src/features/player/CataloguePlayback', () => ({
  usePlayCatalogue: () => ({ songs: mockPlaySongs }),
  albumTracks: () => [],
}));

const me = 'listener@example.com';
type Row = Record<string, any>;
type Call = { method: string; path: string; body?: Row };

// A stand-in for the Base44 entity routes, holding its own rows.
let rows: Record<string, Row[]>;
let calls: Call[];
let fail: (call: Call) => boolean;
let hold: Promise<void> | undefined;
let nextId: number;

const matches = (row: Row, q: Row) =>
  Object.entries(q).every(([key, value]) =>
    Array.isArray(row[key]) ? row[key].includes(value) : row[key] === value,
  );
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status });

const fetchMock = jest.spyOn(globalThis, 'fetch');
async function answer(input: unknown, init?: RequestInit) {
  const url = new URL(String(input));
  const path = url.pathname.split('/').slice(4).join('/');
  const call: Call = {
    method: init?.method ?? 'GET',
    path,
    body: init?.body ? JSON.parse(String(init.body)) : undefined,
  };
  if (path === 'auth/login')
    return json(200, { access_token: 't', user: { id: 'm1', email: me } });
  calls.push(call);
  if (call.method !== 'GET') await hold;
  if (fail(call)) return json(500, { error: 'down' });
  if (path.startsWith('functions/')) return json(200, { success: true });
  const [, entity, id] = path.split('/');
  const table = (rows[entity] ??= []);
  if (call.method === 'POST') {
    const row = { id: `new-${++nextId}`, ...call.body };
    table.unshift(row);
    return json(200, row);
  }
  if (id) {
    const row = table.find(item => item.id === id);
    if (!row) return json(404, { error: 'Not found' });
    if (call.method === 'PUT') Object.assign(row, call.body);
    if (call.method === 'DELETE') table.splice(table.indexOf(row), 1);
    return json(200, row);
  }
  const q = JSON.parse(url.searchParams.get('q') ?? '{}');
  const skip = Number(url.searchParams.get('skip') ?? 0);
  const limit = Number(url.searchParams.get('limit') ?? 50);
  return json(
    200,
    table.filter(row => matches(row, q)).slice(skip, skip + limit),
  );
}

const cover = (id: string) => ({
  id,
  title: `Song ${id}`,
  subtitle: 'ASA',
  artwork: { uri: `https://cdn.test/${id}.jpg` },
});
const song = (id: string) => coverToSong(cover(id))!;
const like = (id: string, email = me) => ({
  id: `like-${id}`,
  user_email: email,
  track_id: id,
  track_title: `Song ${id}`,
  artist_name: 'ASA',
});
const writes = () => calls.filter(call => call.method !== 'GET');

let errors: string[];
let lookups: string[][];
async function library() {
  const store = createLiveLibrary({
    tracks: async ids => {
      lookups.push(ids);
      return ids.filter(id => id !== 'gone').map(cover);
    },
    onError: message => errors.push(message),
  });
  await store.load();
  return store;
}

beforeEach(async () => {
  rows = {
    Like: [like('a'), like('b'), like('x', 'other@example.com')],
    Playlist: [
      {
        id: 'p1',
        name: 'Sunday',
        owner_email: me,
        is_public: true,
        track_ids: ['a', 'b', 'gone'],
        track_count: 3,
      },
      {
        id: 'p2',
        name: 'Choir',
        owner_email: 'other@example.com',
        collaborator_emails: [me],
        track_ids: ['c'],
      },
      {
        id: 'p3',
        name: 'Public',
        owner_email: 'other@example.com',
        is_public: true,
        track_ids: [],
      },
    ],
    ListeningHistory: [
      {
        id: 'h2',
        user_email: me,
        track_id: 'a',
        track_title: 'Song a',
        played_at: new Date().toISOString(),
      },
      {
        id: 'h1',
        user_email: me,
        track_id: 'a',
        track_title: 'Song a',
        played_at: new Date(Date.now() - 60_000).toISOString(),
      },
      {
        id: 'h0',
        user_email: me,
        track_id: 'b',
        track_title: 'Song b',
        played_at: '2020-01-01T10:00:00',
      },
    ],
  };
  calls = [];
  errors = [];
  lookups = [];
  nextId = 0;
  fail = () => false;
  hold = undefined;
  mockPlaySongs.mockClear();
  fetchMock.mockImplementation(answer);
  await signInBase44(me, 'test password');
});
afterEach(() => signOutBase44());
afterAll(() => jest.restoreAllMocks());

it('loads only this member’s likes, playlists and plays', async () => {
  const { data } = (await library()).getState();
  expect(data.songs).toEqual(['a', 'b']);
  expect(data.playlists).toEqual([
    {
      id: 'p1',
      title: 'Sunday',
      songs: ['a', 'b', 'gone'],
      shared: false,
      isPrivate: false,
    },
    { id: 'p2', title: 'Choir', songs: ['c'], shared: true, isPrivate: true },
  ]);
  expect(data.played.map(play => play.id)).toEqual(['a']);
  expect(writes()).toEqual([]);
});

it('reads every page of likes', async () => {
  rows.Like = Array.from({ length: 130 }, (_, n) => like(`t${n}`));
  expect((await library()).getState().data.songs).toHaveLength(130);
});

it('shows a like at once, saves it and tells the creator', async () => {
  let release = () => {};
  hold = new Promise(done => (release = done));
  const store = await library();
  const saving = store.toggleSong(song('c'));
  expect(store.getState().data.songs).toEqual(['c', 'a', 'b']);
  release();
  expect(await saving).toBe(true);
  expect(writes()).toEqual([
    {
      method: 'POST',
      path: 'entities/Like',
      body: {
        user_email: me,
        track_id: 'c',
        track_title: 'Song c',
        artist_name: 'ASA',
        cover_image_url: 'https://cdn.test/c.jpg',
      },
    },
    {
      method: 'POST',
      path: 'functions/notifyTrackLiked',
      body: { track_id: 'c' },
    },
  ]);
});

it('does not add a second like made elsewhere', async () => {
  const store = await library();
  rows.Like.push(like('c'));
  await store.toggleSong(song('c'));
  expect(writes()).toEqual([]);
  expect(store.getState().data.songs).toContain('c');
});

it('removes every duplicate row of a like', async () => {
  rows.Like.push({ ...like('a'), id: 'like-a2' });
  const store = await library();
  await store.toggleSong(song('a'));
  expect(rows.Like.map(row => row.id)).toEqual(['like-b', 'like-x']);
});

it('keeps the like when the creator cannot be told', async () => {
  const store = await library();
  fail = call => call.path.startsWith('functions/');
  expect(await store.toggleSong(song('c'))).toBe(true);
  expect(store.getState().data.songs).toContain('c');
  expect(errors).toEqual([]);
});

it('undoes a like the server refused', async () => {
  const store = await library();
  fail = call => call.method === 'POST';
  expect(await store.toggleSong(song('c'))).toBe(false);
  expect(store.getState().data.songs).toEqual(['a', 'b']);
  expect(errors).toHaveLength(1);
});

it('ends on the last tap when a heart is tapped quickly', async () => {
  const store = await library();
  await Promise.all([
    store.toggleSong(song('c')),
    store.toggleSong(song('c')),
    store.toggleSong(song('c')),
  ]);
  expect(store.getState().data.songs).toContain('c');
  expect(rows.Like.filter(row => row.track_id === 'c')).toHaveLength(1);
});

it('refuses changes until the library has loaded', async () => {
  fail = () => true;
  const store = await library();
  expect(store.getState().status).toBe('error');
  expect(await store.toggleSong(song('a'))).toBe(false);
  expect(writes()).toEqual([]);
});

it('creates a private playlist owned by the member', async () => {
  const store = await library();
  const id = await store.createPlaylist('Evening');
  expect(writes()[0].body).toEqual({
    name: 'Evening',
    description: '',
    owner_email: me,
    is_public: false,
    track_ids: [],
    track_count: 0,
  });
  expect(store.getState().data.playlists[0]).toMatchObject({
    id,
    title: 'Evening',
  });
});

it('adds to the server’s copy of a playlist and keeps the count right', async () => {
  const store = await library();
  // Changed on the website since the app loaded it.
  rows.Playlist[0].track_ids = ['b', 'z'];
  await store.addSongs(['p1'], ['c', 'b']);
  expect(rows.Playlist[0]).toMatchObject({
    track_ids: ['b', 'z', 'c'],
    track_count: 3,
  });
  expect(store.getState().data.playlists[0].songs).toEqual(['b', 'z', 'c']);
});

it('does not lose songs added in quick succession', async () => {
  const store = await library();
  await Promise.all([
    store.addSongs(['p1'], ['c']),
    store.addSongs(['p1'], ['d']),
    store.removeSong('p1', 'a'),
  ]);
  expect(rows.Playlist[0].track_ids).toEqual(['b', 'gone', 'c', 'd']);
  expect(rows.Playlist[0].track_count).toBe(4);
});

it('restores a playlist that could not be renamed or deleted', async () => {
  const store = await library();
  const before = store.getState().data.playlists;
  fail = call => call.method !== 'GET';
  expect(await store.renamePlaylist('p1', 'New')).toBe(false);
  expect(await store.deletePlaylist('p1')).toBe(false);
  expect(store.getState().data.playlists).toEqual(before);
});

it('treats a playlist that is already gone as deleted', async () => {
  const store = await library();
  rows.Playlist.shift();
  expect(await store.deletePlaylist('p1')).toBe(true);
});

it('looks up playlist songs once, even those that no longer exist', async () => {
  const store = await library();
  await store.loadSongs(['a', 'b', 'gone']);
  await store.loadSongs(['a', 'b', 'gone']);
  expect(lookups.flat().filter(id => id === 'gone')).toHaveLength(1);
  expect(
    store
      .getState()
      .findSongs(['gone', 'b', 'a'])
      .map(item => item.id),
  ).toEqual(['b', 'a']);
});

it('writes one history row for a play', async () => {
  recordPlay({ id: 'c', title: 'Song c', artist: 'ASA' });
  await Promise.resolve();
  expect(writes()).toEqual([
    {
      method: 'POST',
      path: 'entities/ListeningHistory',
      body: {
        user_email: me,
        track_id: 'c',
        track_title: 'Song c',
        artist_name: 'ASA',
        played_at: expect.stringMatching(/Z$/),
        duration_listened: 0,
      },
    },
  ]);
});

it('reads server dates without a time zone as UTC', () => {
  expect(parseServerDate('2026-12-15T10:00:00')).toBe(
    Date.UTC(2026, 11, 15, 10),
  );
  expect(parseServerDate('2026-12-15T10:00:00+05:00')).toBe(
    Date.UTC(2026, 11, 15, 5),
  );
});

// --- Screens ----------------------------------------------------------------

const source: CatalogSource = {
  ...previewCatalogSource,
  kind: 'live',
  tracks: async ids => ids.filter(id => id !== 'gone').map(cover),
};

const settle = () =>
  act(async () => {
    await new Promise<void>(done => setTimeout(() => done(), 20));
  });

async function openLibrary() {
  let view!: ReactTestRenderer;
  await act(async () => {
    view = create(
      <ToastProvider>
        <CatalogProvider source={source}>
          <LiveLibraryProvider>
            <LibraryScreen
              topInset={0}
              bottomInset={0}
              foreground
              onBack={() => {}}
              onOpen={() => {}}
              onBrowseReleases={() => {}}
            />
          </LiveLibraryProvider>
        </CatalogProvider>
      </ToastProvider>,
    );
  });
  await settle();
  return view;
}
const shown = (view: ReactTestRenderer) => JSON.stringify(view.toJSON());
const tap = (view: ReactTestRenderer, text: string) =>
  act(async () => {
    view.root
      .findAll(
        node =>
          node.props.accessibilityRole === 'button' &&
          typeof node.props.onPress === 'function' &&
          node.findAll(child => child.props.children === text).length > 0,
      )[0]
      .props.onPress();
  });

it('shows the member’s library without the preview-only parts', async () => {
  const view = await openLibrary();
  expect(shown(view)).toContain('Sunday');
  expect(shown(view)).not.toContain('Saved albums');
  await tap(view, 'Favorites');
  expect(shown(view)).toContain('Song a');
  expect(shown(view)).not.toContain('Artists');
  await tap(view, 'Song b');
  expect(mockPlaySongs).toHaveBeenCalledWith(['a', 'b'], {
    startId: 'b',
    shuffle: undefined,
  });
  act(() => view.unmount());
});

it('adds an album track to Favorites from its menu', async () => {
  const album = {
    ...cover('al'),
    tracks: [{ id: 'c', title: 'Song c', duration: '3:00' }],
  };
  let view!: ReactTestRenderer;
  await act(async () => {
    view = create(
      <ToastProvider>
        <CatalogProvider source={{ ...source, album: async () => album }}>
          <LiveLibraryProvider>
            <CatalogDetailScreen
              route={{ kind: 'album', title: 'Song al', id: 'al' }}
              topInset={0}
              bottomInset={0}
              premium={false}
              onBack={() => {}}
              onOpen={() => {}}
            />
          </LiveLibraryProvider>
        </CatalogProvider>
      </ToastProvider>,
    );
  });
  await settle();
  const press = (label: string) =>
    act(async () => {
      view.root
        .findAll(
          node =>
            node.props.accessibilityLabel === label &&
            typeof node.props.onPress === 'function',
        )[0]
        .props.onPress();
    });
  // Albums cannot be favorites.
  expect(shown(view)).not.toContain('Favorite album');
  await press('Options for Song c');
  await tap(view, 'Add to Favorites');
  await settle();
  expect(rows.Like[0]).toMatchObject({ track_id: 'c', user_email: me });
  act(() => view.unmount());
});

it('opens a playlist and says which songs are gone', async () => {
  const view = await openLibrary();
  await tap(view, 'Sunday');
  expect(shown(view)).toContain('Song a');
  expect(shown(view)).toContain('no longer available');
  act(() => view.unmount());
});

it('offers a retry when the library cannot load', async () => {
  fail = () => true;
  const view = await openLibrary();
  expect(shown(view)).toContain('Couldn’t load this page');
  fail = () => false;
  await tap(view, 'Try again');
  await settle();
  expect(shown(view)).toContain('Sunday');
  act(() => view.unmount());
});

it('favorites a song under its stored title but shows the clean one', async () => {
  const store = createLiveLibrary({ tracks: async () => [], onError() {} });
  await store.load();
  await store.toggleSong(
    coverToSong({
      id: 'numbered',
      title: 'Praise',
      storedTitle: '03 - Praise',
      subtitle: 'ASA',
    })!,
  );
  const saved = calls.find(
    call => call.method === 'POST' && call.path === 'entities/Like',
  );
  expect(saved?.body?.track_title).toBe('03 - Praise');

  const reopened = createLiveLibrary({ tracks: async () => [], onError() {} });
  await reopened.load();
  expect(reopened.getState().findSongs(['numbered'])[0].title).toBe('Praise');
});
