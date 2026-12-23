import { Share } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { ToastProvider } from '../src/components/Toast';
import { PlayerFlow } from '../src/features/player/presentation/PlayerFlow';

let mockTrack: Record<string, unknown>;
jest.mock('react-native-track-player', () => ({
  ...jest.requireActual('../__mocks__/react-native-track-player'),
  useActiveTrack: () => mockTrack,
  usePlaybackState: () => ({ state: 'playing' }),
  useProgress: () => ({ position: 0, duration: 200, buffered: 0 }),
  useIsPlaying: () => ({ playing: true, bufferingDuringPlay: false }),
  useTrackPlayerEvents: () => {},
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest'),
);
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../src/player/sessionLog', () => ({
  sessionLog: { add: jest.fn(), hydrate: async () => {} },
}));
jest.mock('../src/features/library/useTrackSong', () => ({
  useTrackSong: () => ({ favorite: false, toggle: () => {} }),
}));

const live = {
  id: 't1#1',
  catalogueId: 't1',
  title: 'Rise',
  artist: 'Asa',
  album: 'Morning Psalms',
  albumId: 'al-1',
  artistId: 'ar-1',
};

async function openOptions(track: Record<string, unknown>) {
  mockTrack = track;
  const onOpen = jest.fn();
  let view!: ReactTestRenderer;
  await act(async () => {
    view = create(
      <ToastProvider>
        <PlayerFlow
          onClose={() => {}}
          onOpen={onOpen}
          onViewPlaylist={() => {}}
        />
      </ToastProvider>,
    );
  });
  await act(async () => {
    view.root
      .findAll(
        node =>
          node.props.accessibilityLabel === 'Track options' &&
          node.props.onPress,
      )[0]
      .props.onPress();
  });
  // The innermost pressable holding this text.
  const option = (title: string) =>
    view.root
      .findAll(
        node =>
          node.props.accessibilityRole === 'button' &&
          'disabled' in node.props &&
          node.findAll(child => child.props.children === title).length > 0,
      )
      .filter(node => typeof node.type !== 'string')[0];
  return { onOpen, option, close: () => act(() => view.unmount()) };
}

it('opens the artist and album of a catalogue track', async () => {
  const { onOpen, option, close } = await openOptions(live);
  act(() => option('Go to artist').props.onPress());
  act(() => option('Go to album').props.onPress());
  expect(onOpen.mock.calls).toEqual([
    [{ kind: 'artist', title: 'Asa', id: 'ar-1' }],
    [{ kind: 'album', title: 'Morning Psalms', id: 'al-1' }],
  ]);
  close();
});

it('finds an artist by name and offers no album for a single', async () => {
  const { onOpen, option, close } = await openOptions({
    ...live,
    album: undefined,
    albumId: undefined,
    artistId: undefined,
  });
  expect(option('Go to album').props.disabled).toBe(true);
  act(() => option('Go to artist').props.onPress());
  expect(onOpen).toHaveBeenCalledWith({
    kind: 'artist',
    title: 'Asa',
    id: undefined,
  });
  close();
});

it('shares the playing track by its catalogue id', async () => {
  const share = jest
    .spyOn(Share, 'share')
    .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
  const { option, close } = await openOptions(live);
  await act(async () => option('Share').props.onPress());
  expect(share).toHaveBeenCalledWith({
    message: 'Rise by Asa',
    url: 'https://revivesoulmusic.com/functions/shareTrack?id=t1',
  });
  close();
  share.mockRestore();
});
