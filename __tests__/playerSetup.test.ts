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
