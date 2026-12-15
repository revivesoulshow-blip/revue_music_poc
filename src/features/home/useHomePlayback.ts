import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import TrackPlayer from 'react-native-track-player';
import { sampleSource } from '../../data/sampleSource';
import { replaceQueue, setupPlayer } from '../../player/setup';
import { sessionLog } from '../../player/sessionLog';

// Prepares the player. Signed-in members start with an empty player; only the
// design preview loads the sample queue.
export function useHomePlayback(live: boolean) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    'loading',
  );
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => {
    setStatus('loading');
    setAttempt(previous => previous + 1);
  }, []);

  useEffect(() => {
    let active = true;
    async function loadSamples() {
      try {
        await setupPlayer({ empty: live });
        if (live) {
          if (active) setStatus('ready');
          return;
        }
        const [tracks, queue] = await Promise.all([
          sampleSource.getQueue(),
          TrackPlayer.getQueue(),
        ]);
        if (!active) return;
        if (
          !queue.length ||
          queue.some(
            track => !tracks.some(sample => sample.audioUrl === track.url),
          )
        ) {
          await replaceQueue(tracks, sampleSource.name);
        }
        if (active) setStatus('ready');
      } catch (error) {
        sessionLog.add('error', `Home player setup failed: ${String(error)}`);
        if (active) setStatus('error');
      }
    }

    loadSamples();
    return () => {
      active = false;
    };
  }, [attempt, live]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active' || state === 'background') {
        sessionLog.add(
          'app',
          state === 'active' ? 'App opened' : 'App in background',
        );
      }
    });

    return () => subscription.remove();
  }, []);

  return { status, retry };
}
