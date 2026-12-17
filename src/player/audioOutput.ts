import { NativeModules } from 'react-native';

// Opens the phone's own picker for speakers, headphones and AirPlay.
export async function showAudioOutput() {
  await NativeModules.AudioOutput.show();
}
