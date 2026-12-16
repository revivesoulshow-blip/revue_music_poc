import { launchImageLibrary } from 'react-native-image-picker';
import type { PhotoFile } from '../../data/memberPhoto';

// Opens the phone's photo picker. Returns undefined when the member cancels.
export async function pickPhoto(): Promise<PhotoFile | undefined> {
  const result = await launchImageLibrary({
    mediaType: 'photo',
    selectionLimit: 1,
    maxWidth: 800,
    maxHeight: 800,
    // Below 1 the photo is always encoded again, which removes its location
    // and other camera details. Profile photos have a public link.
    quality: 0.8,
    assetRepresentationMode: 'compatible',
  });
  if (result.didCancel) return undefined;
  const photo = result.assets?.[0];
  if (result.errorCode || !photo?.uri)
    throw new Error(result.errorMessage ?? 'No photo was returned.');
  return { uri: photo.uri, type: photo.type ?? 'image/jpeg' };
}
