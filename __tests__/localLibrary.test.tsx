import AsyncStorage from '@react-native-async-storage/async-storage';
import { useState } from 'react';
import {
  act,
  create,
  type ReactTestRenderer,
  type ReactTestInstance,
} from 'react-test-renderer';
import { useLibrary } from '../src/features/library/LibraryContext';
import { LocalLibraryProvider } from '../src/features/library/LocalLibrary';
import {
  findLibrarySong,
  initialLibrary,
} from '../src/features/library/libraryData';
import { Toast, ToastProvider } from '../src/components/Toast';
import { LibraryScreen } from '../src/features/library/presentation/LibraryScreen';
import {
  AddSongsSheet,
  DeletePlaylistSheet,
  OptionsSheet,
  RenamePlaylistSheet,
  NewPlaylistSheet,
} from '../src/features/library/presentation/LibrarySheets';

import { PlayerPlaylistSheet } from '../src/features/player/presentation/PlayerPlaylistSheet';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest'),
);
jest.mock('react-native-track-player', () => ({}));
jest.mock('../src/features/player/CataloguePlayback', () => ({
  usePlayCatalogue: () => ({ songs: jest.fn() }),
}));
jest.mock('../src/features/library/libraryPlayback', () => ({
  playLibrarySongs: jest.fn(),
}));

test('creates a playlist, adds a sample, and restores the playlist on remount', async () => {
  await AsyncStorage.clear();
  let view: ReactTestRenderer;
  let snapshot = initialLibrary;

  function Probe({ allowCreate }: { allowCreate: boolean }) {
    const library = useLibrary();
    snapshot = library.data;
    const [playlistId, setPlaylistId] = useState('');
    if (!allowCreate) return null;
    if (!playlistId)
      return (
        <NewPlaylistSheet
          inset={34}
          onClose={() => {}}
          onCreate={async title => {
            setPlaylistId((await library.createPlaylist(title)) ?? '');
            return true;
          }}
        />
      );
    return (
      <AddSongsSheet
        inset={34}
        existing={[]}
        onClose={() => {}}
        onAdd={ids => library.addSongs([playlistId], ids)}
      />
    );
  }

  async function mount(allowCreate: boolean) {
    await act(async () => {
      view = create(
        <LocalLibraryProvider>
          <Probe allowCreate={allowCreate} />
        </LocalLibraryProvider>,
      );
    });
  }

  function control(role: string, label: string) {
    return view.root.findAll(
      node =>
        node.props.accessibilityRole === role &&
        typeof node.props.onPress === 'function' &&
        node.findAll(
          (child: ReactTestInstance) => child.props.children === label,
        ).length > 0,
    )[0];
  }

  await mount(true);
  const name = view!.root.findAll(
    node =>
      node.props.accessibilityLabel === 'Playlist name' &&
      typeof node.props.onChangeText === 'function',
  )[0];
  act(() => name.props.onChangeText('Evening Mix'));
  await act(async () => control('button', 'Create playlist').props.onPress());
  act(() => control('checkbox', 'Sample Track 1').props.onPress());
  await act(async () =>
    control('button', 'Add selected songs').props.onPress(),
  );
  expect(snapshot.playlists[0]).toMatchObject({
    title: 'Evening Mix',
    songs: ['sample-1'],
  });

  act(() => view.unmount());
  await mount(false);
  expect(snapshot.playlists[0]).toMatchObject({
    title: 'Evening Mix',
    songs: ['sample-1'],
  });
  act(() => view.unmount());
});

test('adds the same player track to selected playlists once and keeps prior entries', async () => {
  await AsyncStorage.clear();
  const song = findLibrarySong('sample-1')!;
  const onFinish = jest.fn();
  let view: ReactTestRenderer;
  let snapshot = initialLibrary;

  function Probe() {
    snapshot = useLibrary().data;
    return (
      <PlayerPlaylistSheet
        song={song}
        bottomInset={34}
        creating={false}
        onStartCreating={() => {}}
        onCancel={() => {}}
        onFinish={onFinish}
      />
    );
  }

  await act(async () => {
    view = create(
      <LocalLibraryProvider>
        <Probe />
      </LocalLibraryProvider>,
    );
  });

  const row = (title: string) =>
    view.root.findAll(
      node =>
        node.props.accessibilityRole === 'checkbox' &&
        node.props.accessibilityLabel === title,
    )[0];
  const done = () =>
    view.root.findAll(
      node =>
        node.props.accessibilityRole === 'button' &&
        typeof node.props.onPress === 'function' &&
        node.findAll(child => child.props.children === 'Done').length > 0,
    )[0];

  act(() => row('Sunday Morning').props.onPress());
  act(() => row('Late Night Worship').props.onPress());
  expect(snapshot.playlists[0].songs).not.toContain(song.id);
  await act(async () => done().props.onPress());
  expect(
    onFinish.mock.calls[0][0].map((playlist: { id: string }) => playlist.id),
  ).toEqual(['sunday', 'late-night']);
  expect(snapshot.playlists[0].songs).toEqual([
    ...initialLibrary.playlists[0].songs,
    song.id,
  ]);
  expect(snapshot.playlists[1].songs).toEqual([
    ...initialLibrary.playlists[1].songs,
    song.id,
  ]);
  expect(snapshot.playlists[2]).toEqual(initialLibrary.playlists[2]);
  expect(row('Sunday Morning').props.accessibilityState).toEqual({
    checked: true,
    disabled: true,
  });

  await act(async () => done().props.onPress());
  expect(onFinish).toHaveBeenLastCalledWith([]);
  expect(snapshot.playlists[0].songs.filter(id => id === song.id)).toHaveLength(
    1,
  );
  act(() => view.unmount());
});

test('opens playlist and song options, defers sharing, and persists local changes', async () => {
  await AsyncStorage.clear();
  let view: ReactTestRenderer;
  let snapshot = initialLibrary;

  function Probe({ showScreen }: { showScreen: boolean }) {
    snapshot = useLibrary().data;
    return showScreen ? (
      <ToastProvider>
        <LibraryScreen
          topInset={54}
          bottomInset={34}
          foreground
          initialPlaylistId="sunday"
          onBack={() => {}}
          onOpen={() => {}}
          onBrowseReleases={() => {}}
        />
        <Toast bottom={150} />
      </ToastProvider>
    ) : null;
  }

  async function mount(showScreen: boolean) {
    await act(async () => {
      view = create(
        <LocalLibraryProvider>
          <Probe showScreen={showScreen} />
        </LocalLibraryProvider>,
      );
    });
  }

  const open = (label: string) =>
    act(() => {
      view.root
        .findAll(
          node =>
            node.props.accessibilityLabel === label &&
            typeof node.props.onPress === 'function',
        )[0]
        .props.onPress();
    });

  const choose = async (title: string) => {
    const sheet = view.root.findByType(OptionsSheet);
    const option = sheet.props.options.find(
      (candidate: { title: string }) => candidate.title === title,
    );
    await act(async () => option.onPress());
  };

  await mount(true);
  open('Playlist options');
  await choose('Share');
  expect(JSON.stringify(view!.toJSON())).toContain(
    'Sharing will be available in Milestone 4.',
  );
  expect(view!.root.findAllByType(OptionsSheet)).toHaveLength(0);

  open('Playlist options');
  await choose('Rename playlist');
  await act(async () =>
    view.root.findByType(RenamePlaylistSheet).props.onSave(' Sunday Sessions '),
  );
  expect(snapshot.playlists[0].title).toBe('Sunday Sessions');

  open('Options for Seven Trumpets');
  await choose('Add to Favorites');
  expect(snapshot.songs).toContain('preview/Seven Trumpets');

  open('Options for Seven Trumpets');
  await choose('Remove from Favorites');
  expect(snapshot.songs).not.toContain('preview/Seven Trumpets');

  open('Options for Seven Trumpets');
  await choose('Remove from playlist');
  expect(snapshot.playlists[0].songs).not.toContain('preview/Seven Trumpets');
  expect(snapshot.playlists[1].songs).toContain('preview/Seven Trumpets');

  open('Playlist options');
  await choose('Delete playlist');
  act(() => view.root.findByType(DeletePlaylistSheet).props.onClose());
  expect(snapshot.playlists[0].id).toBe('sunday');

  act(() => view.unmount());
  await mount(true);
  expect(snapshot.playlists[0].title).toBe('Sunday Sessions');
  expect(snapshot.playlists[0].songs).not.toContain('preview/Seven Trumpets');
  open('Playlist options');
  await choose('Delete playlist');
  await act(async () =>
    view.root.findByType(DeletePlaylistSheet).props.onDelete(),
  );

  act(() => view.unmount());
  await mount(false);
  expect(snapshot.playlists.some(playlist => playlist.id === 'sunday')).toBe(
    false,
  );
  act(() => view.unmount());
});
