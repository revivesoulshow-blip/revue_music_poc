// Android's media controls send Stop after ten minutes on pause. Found on a
// real phone on 1 January 2027: the media library then empties its queue, and
// Play no longer works. The app must not offer Stop there.

const capabilitiesOn = (os: 'android' | 'ios') => {
  let names: unknown[] = [];
  let stop: unknown;
  jest.isolateModules(() => {
    require('react-native').Platform.OS = os;
    const { Capability } = require('react-native-track-player');
    stop = Capability.Stop;
    names = require('../src/player/setup').PLAYER_OPTIONS.capabilities;
  });
  return { names, stop };
};

test('Android is not offered Stop', () => {
  const { names, stop } = capabilitiesOn('android');
  expect(names).toHaveLength(5);
  expect(names).not.toContain(stop);
});

test('iPhone keeps Stop, which pauses', () => {
  const { names, stop } = capabilitiesOn('ios');
  expect(names).toContain(stop);
});

// Android refuses to start the player when playBuffer is above minBuffer, or
// minBuffer above maxBuffer, and counts a missing one as zero.
test.each(['android', 'ios'] as const)(
  'the audio buffer settings are ones %s accepts',
  async os => {
    let given: Record<string, number> = {};
    await new Promise<void>((done, fail) => {
      jest.isolateModules(() => {
        require('react-native').Platform.OS = os;
        const player = require('react-native-track-player').default;
        player.setupPlayer = async (options: typeof given) => {
          given = options;
        };
        require('../src/player/setup').setupPlayer({ empty: true }).then(done, fail);
      });
    });
    const { playBuffer = 0, minBuffer = 0, maxBuffer = 0 } = given;
    expect(playBuffer).toBeLessThanOrEqual(minBuffer);
    expect(minBuffer).toBeLessThanOrEqual(maxBuffer);
  },
);
