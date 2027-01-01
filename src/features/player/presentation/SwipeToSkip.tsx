import { useMemo, useRef, type ReactNode } from 'react';
import { Animated, PanResponder } from 'react-native';

const SWIPE_DISTANCE = 60;
const SWIPE_SPEED = 0.4;
const sideways = (dx: number, dy: number) =>
  Math.abs(dx) > 12 && Math.abs(dx) > 1.5 * Math.abs(dy);

// Left for the next track, right for the previous one. Up and down still
// scrolls, and taps still reach the buttons inside.
export function SwipeToSkip({
  onSkip,
  children,
}: {
  onSkip?: (direction: 'next' | 'previous') => void;
  children: ReactNode;
}) {
  const latest = useRef(onSkip);
  latest.current = onSkip;
  const offset = useRef(new Animated.Value(0)).current;
  const responder = useMemo(() => {
    const settle = () =>
      Animated.spring(offset, {
        toValue: 0,
        bounciness: 0,
        useNativeDriver: true,
      }).start();
    return PanResponder.create({
      // From the first touch: otherwise the Modal around the player takes it,
      // and nothing inside is asked again. Scrolling still cancels this.
      onStartShouldSetPanResponder: () => !!latest.current,
      // For a swipe that begins on a button inside.
      onMoveShouldSetPanResponder: (_, { dx, dy }) =>
        !!latest.current && sideways(dx, dy),
      onPanResponderTerminationRequest: (_, { dx, dy }) => !sideways(dx, dy),
      onPanResponderMove: (_, { dx, dy }) =>
        offset.setValue(sideways(dx, dy) ? dx * 0.6 : 0),
      onPanResponderRelease: (_, { dx, dy, vx }) => {
        const flick = Math.abs(vx) > SWIPE_SPEED && vx * dx > 0;
        if (sideways(dx, dy) && (Math.abs(dx) > SWIPE_DISTANCE || flick))
          latest.current?.(dx < 0 ? 'next' : 'previous');
        settle();
      },
      onPanResponderTerminate: settle,
    });
  }, [offset]);

  return (
    <Animated.View
      testID="swipe-to-skip"
      style={{ transform: [{ translateX: offset }] }}
      {...responder.panHandlers}
    >
      {children}
    </Animated.View>
  );
}
