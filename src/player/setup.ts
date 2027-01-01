import { Platform } from 'react-native';
import TrackPlayer, {
  AppKilledPlaybackBehavior,
  Capability,
  IOSCategory,
  RepeatMode,
  type UpdateOptions,
} from 'react-native-track-player';
import { withQueue } from './queueLock';
import { sampleSource } from '../data/sampleSource';
import type { RsmTrack } from '../data/types';

export const PLAYER_OPTIONS: UpdateOptions = {
  capabilities: [
    Capability.Play,
    Capability.Pause,
    Capability.SkipToNext,
    Capability.SkipToPrevious,
    Capability.SeekTo,
    // Android's media controls send Stop after ten minutes on pause. The media
    // library then empties its queue, and Play has nothing left to play.
    ...(Platform.OS === 'ios' ? [Capability.Stop] : []),
  ],
  // Android lock screen and collapsed notification show only these
  // (play/pause share one slot): previous · play/pause · next.
  compactCapabilities: [Capability.SkipToPrevious, Capability.Play, Capability.Pause, Capability.SkipToNext],
  progressUpdateEventInterval: 1,
  android: {
    appKilledPlaybackBehavior: AppKilledPlaybackBehavior.StopPlaybackAndRemoveNotification,
  },
};

let ready: Promise<void> | null = null;

// Counts queue changes, so slow work for an old queue can tell that a newer
// one has replaced it.
let queueVersion = 0;
export const currentQueueVersion = () => queueVersion;
export const nextQueueVersion = () => ++queueVersion;

// Duration is left to the native player, which reads it from the audio.
export const toPlayerTrack = (t: RsmTrack) => ({
  id: t.id,
  url: t.audioUrl,
  title: t.title,
  artist: t.artist,
  album: t.album,
  artwork: t.artworkUrl,
});

async function init({ empty }: SetupOptions) {
  try {
    await TrackPlayer.setupPlayer({
      // Playback routes to Bluetooth A2DP and AirPlay on its own; the
      // AllowBluetoothA2DP/AllowAirPlay options only apply to PlayAndRecord.
      iosCategory: IOSCategory.Playback,
      autoHandleInterruptions: true,
      // Start after one second of audio instead of two and a half. Android needs
      // all three; the other two are its usual values. iOS decides for itself.
      ...(Platform.OS === 'android'
        ? { minBuffer: 50, maxBuffer: 50, playBuffer: 1 }
        : {}),
      autoUpdateMetadata: true,
    });
  } catch (e) {
    // Fast Refresh re-runs this; the native player is already set up.
    if (!String(e).includes('already been initialized')) throw e;
  }

  await TrackPlayer.updateOptions(PLAYER_OPTIONS);

  // Keep the current queue when the JS side restarts while audio is still
  // playing (Android can recreate the activity around a live service).
  if ((await TrackPlayer.getQueue()).length > 0) return;
  if (empty) return;
  const queue = await sampleSource.getQueue();
  await TrackPlayer.reset();
  await TrackPlayer.add(queue.map(toPlayerTrack));
  // Loop the queue so a 60-minute locked test never runs out of tracks.
  await TrackPlayer.setRepeatMode(RepeatMode.Queue);
}

// Swap the queue for tracks that have fixed audio URLs.
export async function replaceQueue(tracks: RsmTrack[]) {
  nextQueueVersion();
  await setupPlayer({ empty: true });
  await withQueue(async () => {
    await TrackPlayer.reset();
    await TrackPlayer.add(tracks.map(toPlayerTrack));
    await TrackPlayer.setRepeatMode(RepeatMode.Queue);
  });
}

// `empty` leaves the queue empty instead of loading the samples.
type SetupOptions = { empty?: boolean };

export function setupPlayer(options: SetupOptions = {}) {
  if (!ready) {
    ready = init(options).catch(e => {
      ready = null;
      throw e;
    });
  }
  return ready;
}

export async function resetPlaybackSession() {
  nextQueueVersion();
  if (!ready) return;
  await ready;
  try {
    await withQueue(() => TrackPlayer.reset());
    ready = null;
  } catch {
    await TrackPlayer.stop();
  }
}
