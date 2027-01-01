import TrackPlayer, { RepeatMode } from 'react-native-track-player';
import { prepareNeighbour } from './cataloguePlayback';
import { setPendingSkip } from './pendingSkip';

type Direction = 'next' | 'previous';

// Skips take turns, so quick taps move one track each.
let last: Promise<void> = Promise.resolve();
let waiting = 0;
// Where the waiting skips started, and how far they go together.
let origin: Promise<number | undefined> | undefined;
let steps = 0;
// The player reports its new track a moment after the skip.
const SETTLE_MS = 300;

async function showTarget() {
  const [start, queue, repeat] = await Promise.all([
    origin,
    TrackPlayer.getQueue(),
    TrackPlayer.getRepeatMode(),
  ]);
  if (!waiting || start === undefined) return;
  let index = start + steps;
  if (repeat === RepeatMode.Queue && queue.length)
    index = ((index % queue.length) + queue.length) % queue.length;
  if (queue[index]) setPendingSkip(queue[index]);
}

export function skip(direction: Direction, options: { resume?: boolean } = {}) {
  if (!waiting) {
    origin = TrackPlayer.getActiveTrackIndex();
    steps = 0;
  }
  waiting += 1;
  steps += direction === 'next' ? 1 : -1;
  showTarget().catch(() => {});
  const run = last.then(() => skipNow(direction, options));
  last = run
    .catch(() => {})
    .then(() => {
      waiting -= 1;
      if (waiting) return;
      setTimeout(() => {
        if (!waiting) setPendingSkip(undefined);
      }, SETTLE_MS);
    });
  return run;
}

// On iOS a skip only swaps the player item; when it comes from the lock
// screen in the background the player stays paused on the new track. Resume
// explicitly: always for remote skips, and in the app if it was playing.
async function skipNow(direction: Direction, { resume = false }: { resume?: boolean }) {
  const wasPlaying = await TrackPlayer.getPlayWhenReady();
  try {
    // Get the audio link first. If the network fails, skip anyway: the player
    // then shows its error with a retry.
    const playable = await prepareNeighbour(direction === 'next' ? 1 : -1).catch(() => true);
    if (!playable) return;
    if (direction === 'next') await TrackPlayer.skipToNext();
    else await TrackPlayer.skipToPrevious();
  } catch {
    // Start/end of the queue: nothing to skip to.
    return;
  }
  if (resume || wasPlaying) await TrackPlayer.play();
}
