import { PanResponder, Text } from 'react-native';
import { act, create } from 'react-test-renderer';
import { SwipeToSkip } from '../src/features/player/presentation/SwipeToSkip';

test('swipes left and right change the track; scrolling and small moves do not', async () => {
  const made = jest.spyOn(PanResponder, 'create');
  const onSkip = jest.fn();
  await act(async () => {
    create(
      <SwipeToSkip onSkip={onSkip}>
        <Text>Cover</Text>
      </SwipeToSkip>,
    );
  });
  const config = made.mock.calls[0][0] as Record<string, Function>;
  const starts = (dx: number, dy: number) =>
    config.onMoveShouldSetPanResponder({}, { dx, dy });
  const release = (dx: number, vx = 0, dy = 0) =>
    act(async () => config.onPanResponderRelease({}, { dx, dy, vx }));

  // The Modal around the player would take the touch otherwise.
  expect(config.onStartShouldSetPanResponder()).toBe(true);
  expect(starts(-20, 3)).toBe(true);
  expect(starts(20, 40)).toBe(false);
  expect(starts(5, 0)).toBe(false);

  await release(-80);
  expect(onSkip).toHaveBeenLastCalledWith('next');
  await release(80);
  expect(onSkip).toHaveBeenLastCalledWith('previous');
  await release(-25, -0.9);
  expect(onSkip).toHaveBeenCalledTimes(3);
  await release(-25, 0);
  await release(0, 0);
  await release(-80, -1, 200);
  expect(onSkip).toHaveBeenCalledTimes(3);
});
