import { Alert, NativeModules } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { ToastProvider } from '../src/components/Toast';
import { PlayerFlow } from '../src/features/player/presentation/PlayerFlow';

jest.mock('react-native-track-player', () => ({
  ...jest.requireActual('../__mocks__/react-native-track-player'),
  useActiveTrack: () => ({ id: 't1', title: 'Rise', artist: 'Asa' }),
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

async function pressAudioOutput() {
  let view!: ReactTestRenderer;
  await act(async () => {
    view = create(
      <ToastProvider>
        <PlayerFlow
          onClose={() => {}}
          onOpen={() => {}}
          onViewPlaylist={() => {}}
        />
      </ToastProvider>,
    );
  });
  await act(async () => {
    view.root
      .findAll(
        node =>
          node.props.accessibilityLabel === 'Audio output' &&
          node.props.onPress,
      )[0]
      .props.onPress();
  });
  await act(() => view.unmount());
}

it('opens the phone’s picker, and says so when it cannot', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const show = jest.fn().mockResolvedValue(null);
  NativeModules.AudioOutput = { show };

  await pressAudioOutput();
  expect(show).toHaveBeenCalledTimes(1);
  expect(alert).not.toHaveBeenCalled();

  show.mockRejectedValue(new Error('unavailable'));
  await pressAudioOutput();
  expect(alert).toHaveBeenCalledWith(
    'Playback unavailable',
    'Could not open the audio output picker.',
  );
});
