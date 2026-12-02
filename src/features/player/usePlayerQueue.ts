import { useEffect, useState } from 'react';
import TrackPlayer, {
  Event,
  RepeatMode,
  useTrackPlayerEvents,
  type Track,
} from 'react-native-track-player';

const queueEvents = [
  Event.PlaybackActiveTrackChanged,
  Event.PlaybackQueueEnded,
];
let shuffleOrder: string[] | null = null;
let busy = false;
let nextQueueCopy = 0;

function key(track: Track) {
  return String(track.id);
}

async function snapshot() {
  const [tracks, current, repeat] = await Promise.all([
    TrackPlayer.getQueue(),
    TrackPlayer.getActiveTrackIndex(),
    TrackPlayer.getRepeatMode(),
  ]);
  return { tracks, current, repeat };
}

export function usePlayerQueue(onError: (message: string) => void) {
  const [state, setState] = useState<{
    tracks: Track[];
    current?: number;
    repeat: RepeatMode;
  }>({
    tracks: [],
    repeat: RepeatMode.Off,
  });

  const refresh = () => snapshot().then(setState, () => {});

  useEffect(() => {
    let active = true;
    snapshot().then(
      value => {
        if (active) setState(value);
      },
      () => {},
    );
    return () => {
      active = false;
    };
  }, []);
  useTrackPlayerEvents(queueEvents, refresh);

  async function update(action: () => Promise<unknown>) {
    if (busy) return false;
    busy = true;
    try {
      await action();
      return true;
    } catch {
      onError('The playback queue could not be updated.');
      return false;
    } finally {
      await refresh();
      busy = false;
    }
  }

  return {
    current:
      state.current === undefined ? undefined : state.tracks[state.current],
    upcoming: state.tracks.slice(
      state.current === undefined ? 0 : state.current + 1,
    ),
    repeat: state.repeat,
    shuffled: shuffleOrder !== null,
    move: (track: Track, offset: number) =>
      update(async () => {
        const { tracks, current } = await snapshot();
        const first = current === undefined ? 0 : current + 1;
        const from = tracks.findIndex(item => item.id === track.id);
        if (from < first) return;
        const to = Math.min(tracks.length - 1, Math.max(first, from + offset));
        if (from !== to) await TrackPlayer.move(from, to);
      }),
    clear: () =>
      update(async () => {
        await TrackPlayer.removeUpcomingTracks();
        shuffleOrder = null;
      }),
    append: (track: Track) =>
      update(() =>
        TrackPlayer.add({
          ...track,
          id: `${key(track)}-queued-${Date.now()}-${++nextQueueCopy}`,
        }),
      ),
    cycleRepeat: () =>
      update(async () => {
        const repeat = await TrackPlayer.getRepeatMode();
        const next =
          repeat === RepeatMode.Off
            ? RepeatMode.Queue
            : repeat === RepeatMode.Queue
            ? RepeatMode.Track
            : RepeatMode.Off;
        await TrackPlayer.setRepeatMode(next);
      }),
    toggleShuffle: () =>
      update(async () => {
        const { tracks, current } = await snapshot();
        const first = current === undefined ? 0 : current + 1;
        const order = tracks.slice(first).map(key);
        if (order.length < 2) {
          shuffleOrder = null;
          return;
        }
        let target: string[];
        if (shuffleOrder) {
          const original = shuffleOrder;
          target = original.filter(id => order.includes(id));
          target.push(...order.filter(id => !original.includes(id)));
        } else {
          target = [...order];
          for (let index = target.length - 1; index > 0; index--) {
            const pick = Math.floor(Math.random() * (index + 1));
            [target[index], target[pick]] = [target[pick], target[index]];
          }
        }
        const updated = [...order];
        for (const [index, id] of target.entries()) {
          const from = updated.indexOf(id);
          if (from === index) continue;
          await TrackPlayer.move(first + from, first + index);
          updated.splice(from, 1);
          updated.splice(index, 0, id);
        }
        shuffleOrder = shuffleOrder ? null : order;
      }),
  };
}
