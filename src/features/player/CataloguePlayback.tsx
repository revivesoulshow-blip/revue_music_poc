import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Image } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCatalogSource } from '../../catalog/CatalogProvider';
import type {
  AlbumDetail,
  CatalogRoute,
  Cover,
  GenreRef,
  TrackCover,
} from '../../catalog/catalogTypes';
import { useToast } from '../../components/Toast';
import { ReadOnlyBuildError } from '../../data/base44Source';
import { AudioRefused } from '../../data/signedAudio';
import { setSimilarFinder } from '../../player/autoplay';
import {
  onTrackSkipped,
  playCatalogue,
  type CatalogueTrack,
} from '../../player/cataloguePlayback';
import { PremiumSheet } from './presentation/PremiumSheet';

type Options = {
  // The track the member tapped. Without it, playback starts with the first
  // track they can play.
  start?: number;
  // The same, for a list of ids that still has to be looked up.
  startId?: string;
  shuffle?: boolean;
};

type PlayCatalogue = {
  // A track is being fetched and has not started yet.
  starting: boolean;
  tracks: (tracks: TrackCover[], options?: Options) => void;
  // Library songs, looked up first: only the catalogue knows which of them are
  // Premium or no longer available.
  songs: (ids: string[], options?: Options) => void;
  album: (route: Omit<CatalogRoute, 'kind'>) => void;
  playlist: (playlist: Cover) => void;
  genre: (genre: GenreRef, options?: Options) => void;
};

const PlaybackContext = createContext<PlayCatalogue | null>(null);

// An album's tracks as playable rows.
export const albumTracks = (album: AlbumDetail): TrackCover[] =>
  (album.tracks ?? []).map(track => ({
    id: track.id,
    title: track.title,
    storedTitle: track.storedTitle,
    subtitle: album.subtitle,
    artwork: album.artwork,
    premium: track.premium,
    albumId: album.id,
    albumTitle: album.title,
    artistId: album.artistId,
  }));

function toPlayable(cover: TrackCover): CatalogueTrack[] {
  if (!cover.id) return [];
  const artwork = Image.resolveAssetSource(cover.artwork);
  return [
    {
      id: cover.id,
      title: cover.title,
      storedTitle: cover.storedTitle,
      artist: cover.subtitle,
      album: cover.albumTitle,
      artworkUrl:
        // The player can only show artwork it can download.
        artwork && /^https?:/i.test(artwork.uri) ? artwork.uri : undefined,
      premium: cover.premium,
      albumId: cover.albumId,
      artistId: cover.artistId,
    },
  ];
}

export function CataloguePlaybackProvider({
  children,
}: {
  children: ReactNode;
}) {
  const source = useCatalogSource();
  const { bottom } = useSafeAreaInsets();
  const toast = useToast();
  const toastRef = useRef(toast);
  toastRef.current = toast;
  const [starting, setStarting] = useState(false);
  const [premiumItem, setPremiumItem] = useState<Cover>();

  useEffect(
    () =>
      onTrackSkipped(({ title, reason }) =>
        toastRef.current.show(
          reason === 'premium'
            ? `Skipped “${title}”. This content requires Crown membership.`
            : `Skipped “${title}”, which isn’t available to play.`,
        ),
      ),
    [],
  );

  useEffect(
    () =>
      setSimilarFinder(async trackId =>
        (await source.similar(trackId)).flatMap(toPlayable),
      ),
    [source],
  );

  const play = useMemo(() => {
    let latest = 0;

    async function run(
      load: () => Promise<TrackCover[]>,
      options: Options = {},
    ) {
      if (source.kind === 'preview') {
        toastRef.current.defer('Catalogue playback');
        return;
      }
      const { startId, shuffle } = options;
      let { start } = options;
      const request = ++latest;
      setStarting(true);
      let covers: TrackCover[] = [];
      try {
        covers = (await load()).filter(cover => cover.id);
        // A newer tap wins over a list that was still loading.
        if (request !== latest) return;
        if (!covers.length) {
          toastRef.current.show('There’s nothing to play here yet.');
          return;
        }
        if (startId !== undefined) {
          start = covers.findIndex(cover => cover.id === startId);
          if (start < 0) {
            toastRef.current.show('This song isn’t available to play anymore.');
            return;
          }
        }
        await playCatalogue(covers.flatMap(toPlayable), { start, shuffle });
      } catch (error) {
        if (request !== latest) return;
        const item = covers[start ?? 0];
        if (error instanceof AudioRefused && item) {
          if (error.reason === 'premium') setPremiumItem(item);
          else
            toastRef.current.show(
              `“${item.title}” isn’t available to play right now.`,
            );
        } else if (error instanceof ReadOnlyBuildError)
          toastRef.current.show(
            'Playback is switched off in the testing build.',
          );
        else
          toastRef.current.show(
            'Couldn’t start playback. Check your connection and try again.',
          );
      } finally {
        if (request === latest) setStarting(false);
      }
    }

    return {
      tracks: (tracks: TrackCover[], options?: Options) => {
        run(async () => tracks, options);
      },
      songs: (ids: string[], options?: Options) => {
        run(() => source.tracks(ids), options);
      },
      album: (route: Omit<CatalogRoute, 'kind'>) => {
        run(async () => {
          const album = await source.album({ ...route, kind: 'album' });
          return album ? albumTracks(album) : [];
        });
      },
      playlist: (playlist: Cover) => {
        run(async () => (await source.playlist(playlist))?.tracks ?? []);
      },
      genre: (genre: GenreRef, options?: Options) => {
        run(() => source.rankedTracks(genre), options);
      },
    };
  }, [source]);

  const value = useMemo(() => ({ ...play, starting }), [play, starting]);

  return (
    <PlaybackContext.Provider value={value}>
      {children}
      {premiumItem && (
        <PremiumSheet
          item={premiumItem}
          bottomInset={bottom}
          onClose={() => setPremiumItem(undefined)}
        />
      )}
    </PlaybackContext.Provider>
  );
}

export function usePlayCatalogue() {
  const value = useContext(PlaybackContext);
  if (!value) throw new Error('CataloguePlaybackProvider is missing.');
  return value;
}
