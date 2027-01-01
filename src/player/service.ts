import { Platform } from 'react-native';
import TrackPlayer, { Event, State } from 'react-native-track-player';
import { skip } from './controls';
import { continueAfterQueue, limitPreviewRepeat, onPlaying, recoverPlayback, resume, seekWithin, watchStall } from './cataloguePlayback';
import { watchConnection } from './reconnect';
import { PLAYER_OPTIONS } from './setup';
import { devLog } from '../devLog';

// Runs in the native playback service, so it keeps handling lock-screen,
// headset, Bluetooth and car controls while the app is in the background.
export async function PlaybackService() {
  TrackPlayer.addEventListener(Event.RemotePlay, () => {
    resume().catch(err => devLog(`Could not resume: ${err}`));
  });
  TrackPlayer.addEventListener(Event.RemotePause, () => {
    TrackPlayer.pause();
  });
  TrackPlayer.addEventListener(Event.RemoteNext, () => {
    skip('next', { resume: true });
  });
  TrackPlayer.addEventListener(Event.RemotePrevious, () => {
    skip('previous', { resume: true });
  });
  TrackPlayer.addEventListener(Event.RemoteSeek, e => {
    seekWithin(e.position).catch(err => devLog(`Could not seek: ${err}`));
  });
  // Paused rather than stopped, so Play continues from the same place.
  TrackPlayer.addEventListener(Event.RemoteStop, () => {
    TrackPlayer.pause();
  });

  TrackPlayer.addEventListener(Event.PlaybackActiveTrackChanged, e => {
    if (e.track) limitPreviewRepeat().catch(() => {});
  });

  TrackPlayer.addEventListener(Event.PlaybackQueueEnded, () => {
    continueAfterQueue().catch(err => devLog(`Autoplay could not continue: ${err}`));
  });

  TrackPlayer.addEventListener(Event.PlaybackError, async e => {
    devLog(`Playback error: ${e.code ?? ''} ${e.message}`);
    try {
      await recoverPlayback();
    } catch (err) {
      devLog(`Could not get a new audio link: ${err}`);
    }
  });

  watchConnection();

  let lastState: State | undefined;
  let commandsRefreshed = false;
  TrackPlayer.addEventListener(Event.PlaybackState, ({ state }) => {
    if (state === lastState) return;
    lastState = state;
    watchStall(state);
    // iOS enables lock-screen commands when a track loads. The first track
    // loads before the audio session is active, so next/previous stay greyed
    // out until the track changes. Re-apply them once playback has started.
    if (state === State.Playing && !commandsRefreshed && Platform.OS === 'ios') {
      commandsRefreshed = true;
      TrackPlayer.updateOptions(PLAYER_OPTIONS);
    }
  });

  TrackPlayer.addEventListener(Event.PlaybackProgressUpdated, async e => {
    const { state } = await TrackPlayer.getPlaybackState();
    if (state === State.Playing) onPlaying(e.position, e.duration).catch(() => {});
  });

  // Android runs this as a background task and stops all JS timers once it
  // finishes while the app is in the background. fetch needs a timer to deliver
  // its answer, so without this no audio link arrives with the screen locked
  // and playback stops after the current song. The task lasts as long as the
  // player does.
  if (Platform.OS === 'android') await new Promise<never>(() => {});
}
