import { Linking, Platform, Share } from 'react-native';
import { useToast } from './components/Toast';

const SITE = 'https://revivesoulmusic.com';

// The live pages, opened in the browser. RSM asks that their text is never
// copied into the app (decision R3), so a change reaches installed copies.
export const PAGES = {
  terms: `${SITE}/TermsOfService`,
  privacy: `${SITE}/PrivacyPolicy`,
  support: `${SITE}/Support`,
  accountDeletion: `${SITE}/AccountDeletion`,
};

export type Shared = {
  kind: 'track' | 'album' | 'artist' | 'playlist';
  // The Base44 record id. Preview items have none and can't be shared.
  id?: string;
  title: string;
  by?: string;
  isPrivate?: boolean;
};

// RSM's approved addresses (decision R4). Only tracks have a page with a
// preview card; it sends people on to the track.
const PATHS = {
  track: 'functions/shareTrack',
  album: 'Album',
  artist: 'Artist',
  playlist: 'Playlist',
};

export const shareUrl = (kind: Shared['kind'], id: string) =>
  `${SITE}/${PATHS[kind]}?id=${encodeURIComponent(id)}`;

const open = (message: string, url: string) =>
  Share.share(
    Platform.OS === 'ios'
      ? { message, url }
      : // Android has no separate field for the link.
        { message: `${message}\n${url}` },
  );

// iOS drops a share sheet opened while another sheet is still closing.
const SHEET_CLOSE_MS = Platform.OS === 'ios' ? 450 : 0;

export function useLinks() {
  const toast = useToast();

  const send = async (message: string, url: string) => {
    try {
      await open(message, url);
    } catch {
      toast.show('We couldn’t open sharing. Please try again.');
    }
  };

  return {
    openPage: (page: keyof typeof PAGES) => {
      Linking.openURL(PAGES[page]).catch(() =>
        toast.show('We couldn’t open the page. Please try again.'),
      );
    },
    shareApp: () => send('Revive Soul Music', SITE),
    share: async (item: Shared, { afterSheet = false } = {}) => {
      // The website shows a private playlist to nobody else, so a link to it
      // would only lead to an error.
      if (item.isPrivate) {
        toast.show('This playlist is private, so others can’t open a link.');
        return;
      }
      if (!item.id) {
        toast.show('This can’t be shared.');
        return;
      }
      if (afterSheet)
        await new Promise<void>(done => setTimeout(done, SHEET_CLOSE_MS));
      await send(
        item.by ? `${item.title} by ${item.by}` : item.title,
        shareUrl(item.kind, item.id),
      );
    },
  };
}
