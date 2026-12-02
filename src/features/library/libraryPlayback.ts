import { Alert } from 'react-native';
import TrackPlayer from 'react-native-track-player';
import { sampleSource } from '../../data/sampleSource';
import { replaceQueue } from '../../player/setup';
import type { LibrarySong } from './libraryData';

let replacing = false;

export async function playLibrarySongs(songs: LibrarySong[], shuffle = false) {
  const tracks = songs.flatMap(song => (song.sample ? [song.sample] : []));
  if (!tracks.length || replacing) return;

  if (shuffle) {
    for (let index = tracks.length - 1; index > 0; index--) {
      const target = Math.floor(Math.random() * (index + 1));
      [tracks[index], tracks[target]] = [tracks[target], tracks[index]];
    }
  }

  replacing = true;
  try {
    await replaceQueue(tracks, sampleSource.name);
    await TrackPlayer.play();
  } catch {
    Alert.alert(
      'Playback unavailable',
      'The selected sample tracks could not be played.',
    );
  } finally {
    replacing = false;
  }
}
