import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import TrackPlayer from 'react-native-track-player';
import { sampleSource } from '../../data/sampleSource';
import { replaceQueue, setupPlayer } from '../../player/setup';
import { sessionLog } from '../../player/sessionLog';

export function useHomePlayback() {
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    'loading',
  );

  useEffect(() => {
    let active = true;
    async function loadSamples() {
      try {
        await setupPlayer({ sampleOnly: true });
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
        sessionLog.add('error', `Home sample queue failed: ${String(error)}`);
        if (active) setStatus('error');
      }
    }

    loadSamples();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active' || state === 'background') {
        sessionLog.add(
          'app',
          state === 'active' ? 'App opened' : 'App in background',
        );
      }
    });

    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return status;
}
