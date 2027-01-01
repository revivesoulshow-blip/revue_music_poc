import { useSyncExternalStore } from 'react';
import { useActiveTrack, type Track } from 'react-native-track-player';

// The track a skip is on its way to. Its audio link takes about a second to
// arrive, and the screen should not wait for that (handoff 04 allows links only
// shortly before a track plays, so they cannot be ready earlier).
let pending: Track | undefined;
const listeners = new Set<() => void>();

export const pendingSkip = () => pending;

export function setPendingSkip(track: Track | undefined) {
  if (track === pending) return;
  pending = track;
  listeners.forEach(listener => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const usePendingSkip = () => useSyncExternalStore(subscribe, pendingSkip);

// The track to show: the one a skip is going to, otherwise the active one.
export function useShownTrack() {
  const active = useActiveTrack();
  return usePendingSkip() ?? active;
}
