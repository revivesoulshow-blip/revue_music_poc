import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CatalogueTrack } from './cataloguePlayback';

// Autoplay: when the queue ends, keep playing the same artist or genre. The
// player asks here for more songs; the live catalogue provides them.

const KEY = 'rsm.profile.autoplay.v1';

// On until the member turns it off.
export async function isAutoplayOn() {
  try {
    return (await AsyncStorage.getItem(KEY)) !== 'false';
  } catch {
    return true;
  }
}

export const saveAutoplay = (on: boolean) =>
  AsyncStorage.setItem(KEY, String(on));

type FindSimilar = (trackId: string) => Promise<CatalogueTrack[]>;
let finder: FindSimilar | undefined;

export function setSimilarFinder(find: FindSimilar) {
  finder = find;
  return () => {
    if (finder === find) finder = undefined;
  };
}

export const findSimilar: FindSimilar = async trackId =>
  finder ? finder(trackId) : [];
