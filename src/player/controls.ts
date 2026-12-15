import TrackPlayer from 'react-native-track-player';
import { prepareNeighbour } from './cataloguePlayback';

// On iOS a skip only swaps the player item; when it comes from the lock
// screen in the background the player stays paused on the new track. Resume
// explicitly: always for remote skips, and in the app if it was playing.
export async function skip(direction: 'next' | 'previous', { resume = false } = {}) {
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
