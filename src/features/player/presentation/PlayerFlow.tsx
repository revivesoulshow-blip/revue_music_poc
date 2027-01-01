import { useEffect, useState, useSyncExternalStore } from 'react';
import {
  Alert,
  Image,
  Modal,
  Platform,
  ScrollView,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTrackSong } from '../../library/useTrackSong';
import type { LibraryPlaylist, LibrarySong } from '../../library/libraryData';
import TrackPlayer, {
  RepeatMode,
  State,
  type Track,
  usePlaybackState,
} from 'react-native-track-player';
import { StatusBanner } from '../../states/presentation/StatusBanner';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { placeholderArtwork } from '../../../catalog/base44Mapping';
import type { CatalogRoute } from '../../../catalog/catalogTypes';
import { featuredRelease } from '../../../catalog/previewCatalog';
import { Toast, useToast } from '../../../components/Toast';
import { useLinks } from '../../../links';
import { Artwork } from '../../../components/Artwork';
import { colors, radius } from '../../../theme';
import { showAudioOutput } from '../../../player/audioOutput';
import {
  endedPreviewId,
  isCatalogueTrack,
  onPreviewEnded,
  resume,
} from '../../../player/cataloguePlayback';
import { skip } from '../../../player/controls';
import { useShownTrack } from '../../../player/pendingSkip';
import { usePlayerQueue } from '../usePlayerQueue';
import {
  IconButton,
  PlayerProgress,
  Transport,
  playerType,
} from './PlayerControls';
import {
  PremiumPreviewBadge,
  PreviewEndedSheet,
  type PlayerDesignPreview,
} from './PremiumPreview';
import {
  PlayerPlaylistSheet,
  PlaylistAddedNotice,
} from './PlayerPlaylistSheet';
import { QueueScreen } from './QueueScreen';
import { SwipeToSkip } from './SwipeToSkip';
import { TrackOptions } from './TrackOptions';

function showError(message: string) {
  Alert.alert('Playback unavailable', message);
}

type Notice =
  | { kind: 'queue' }
  | { kind: 'playlists'; playlists: LibraryPlaylist[] };

export function PlayerFlow({
  onClose,
  onOpen,
  onViewPlaylist,
  designPreview,
}: {
  onClose: () => void;
  // Opens a catalogue page in place of the player.
  onOpen: (route: CatalogRoute) => void;
  onViewPlaylist: (id?: string) => void;
  designPreview?: PlayerDesignPreview;
}) {
  const { top, bottom } = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [page, setPage] = useState<
    'player' | 'queue' | 'options' | 'playlists' | 'newPlaylist'
  >('player');
  const [notice, setNotice] = useState<Notice>();
  const [playlistSong, setPlaylistSong] = useState<LibrarySong>();
  const toast = useToast();
  const links = useLinks();
  const track = useShownTrack();
  const playback = usePlaybackState();
  const livePreview =
    !designPreview && track?.isPreview ? (track as Track) : undefined;
  const endedPreview = useSyncExternalStore(onPreviewEnded, endedPreviewId);
  // The preview whose "Preview ended" sheet was closed.
  const [dismissedPreview, setDismissedPreview] = useState<string>();
  const previewId = designPreview ? 'design' : String(livePreview?.id ?? '');
  const previewEnded = designPreview
    ? designPreview === 'ended'
    : !!livePreview &&
      (playback.state === State.Ended || endedPreview === previewId);
  const showEnded = previewEnded && dismissedPreview !== previewId;
  useEffect(() => {
    // Playing the preview again can show the sheet again.
    if (!previewEnded) setDismissedPreview(undefined);
  }, [previewEnded]);
  const editingPlaylists = page === 'playlists' || page === 'newPlaylist';
  const contentHidden = page === 'options' || editingPlaylists || showEnded;
  const displayTitle = designPreview ? featuredRelease.title : track?.title;
  const displayArtist = designPreview
    ? featuredRelease.subtitle
    : track?.artist;
  const displayAlbum = designPreview ? featuredRelease.title : track?.album;
  const displayArtwork = designPreview
    ? Image.resolveAssetSource(featuredRelease.artwork)?.uri
    : track?.artwork;
  const [retrying, setRetrying] = useState(false);

  async function retryTrack() {
    setRetrying(true);
    try {
      if (isCatalogueTrack(track)) await resume();
      else {
        await TrackPlayer.retry();
        await TrackPlayer.play();
      }
    } catch {
      showError('Could not retry this track.');
    } finally {
      setRetrying(false);
    }
  }
  const {
    song: availableSong,
    favorite,
    toggle: onFavorite,
  } = useTrackSong(track);
  const queue = usePlayerQueue(showError);
  const artworkSize = Math.max(0, Math.min(width - 48, height * 0.43, 420));

  const navigate = (next: typeof page) => {
    setNotice(undefined);
    setPage(next);
  };

  const goBack = () => {
    if (showEnded) setDismissedPreview(previewId);
    else if (page === 'newPlaylist') navigate('playlists');
    else if (page === 'playlists') navigate('options');
    else if (page === 'player') onClose();
    else navigate('player');
  };

  const deferAction = (feature: string) => {
    navigate('player');
    toast.defer(feature);
  };
  const openArtist = () => {
    if (!isCatalogueTrack(track)) deferAction('Artist links');
    else
      onOpen({
        kind: 'artist',
        title: track.artist ?? 'Artist',
        id: track.artistId,
      });
  };
  const openAlbum = () => {
    if (!isCatalogueTrack(track)) deferAction('Album links');
    else
      onOpen({
        kind: 'album',
        title: track.album ?? 'Album',
        id: track.albumId,
      });
  };
  const shareTrack = () => {
    if (!track) return;
    navigate('player');
    links.share({
      kind: 'track',
      id: isCatalogueTrack(track) ? track.catalogueId : undefined,
      title: track.title ?? 'Track',
      by: track.artist,
    });
  };
  const chooseOutput = () => {
    showAudioOutput().catch(() =>
      showError('Could not open the audio output picker.'),
    );
  };

  const swipeTo = (direction: 'next' | 'previous') => {
    skip(direction).catch(() => showError('Playback could not be changed.'));
  };

  const appendTrack = async () => {
    if (!track) return;
    if (await queue.append(track)) {
      navigate('player');
      setNotice({ kind: 'queue' });
    }
  };

  const clearQueue = () =>
    Alert.alert(
      'Clear upcoming tracks?',
      'The current track stays in the player.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: () => {
            queue.clear();
          },
        },
      ],
    );

  const transport = {
    shuffled: queue.shuffled,
    repeat: queue.repeat,
    onShuffle: () => {
      queue.toggleShuffle();
    },
    onRepeat: () => {
      queue.cycleRepeat();
    },
    onError: showError,
  };

  return (
    <Modal
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={goBack}
      visible
    >
      <View style={[styles.screen, { paddingTop: top }]}>
        <PlayerBackdrop artwork={displayArtwork} />
        {page === 'queue' ? (
          <>
            <QueueScreen
              current={queue.current ?? track}
              upcoming={queue.upcoming}
              onClose={goBack}
              onClear={clearQueue}
              onMove={(item, offset) => {
                queue.move(item, offset);
              }}
            />
            <View style={[styles.queueControls, { paddingBottom: bottom + 6 }]}>
              <PlayerProgress compact onError={showError} />
              <Transport compact {...transport} />
            </View>
          </>
        ) : (
          <View
            style={styles.contentScreen}
            accessibilityElementsHidden={contentHidden}
            importantForAccessibility={
              contentHidden ? 'no-hide-descendants' : 'auto'
            }
          >
            <View style={styles.topBar}>
              <IconButton
                label="Close Now Playing"
                artwork={require('../assets/down.png')}
                width={24}
                onPress={goBack}
              />
              <View style={styles.context}>
                <Text style={playerType.overline}>
                  {displayAlbum ? 'PLAYING FROM ALBUM' : 'NOW PLAYING'}
                </Text>
                {displayAlbum ? (
                  <Text
                    numberOfLines={1}
                    style={[playerType.callout, styles.white]}
                  >
                    {displayAlbum}
                  </Text>
                ) : null}
              </View>
              <IconButton
                label="Track options"
                artwork={require('../assets/more.png')}
                width={22}
                onPress={
                  track && !designPreview
                    ? () => navigate('options')
                    : undefined
                }
              />
            </View>
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.content}
            >
              <SwipeToSkip onSkip={designPreview ? undefined : swipeTo}>
                <View style={styles.artwork}>
                  <Artwork
                    key={displayArtwork}
                    uri={displayArtwork}
                    size={artworkSize}
                    radius={radius.xl}
                  />
                </View>
                <View style={styles.titleRow}>
                  <View style={styles.titleText}>
                    <Text accessibilityRole="header" style={playerType.heading}>
                      {displayTitle ?? 'Nothing playing'}
                    </Text>
                    {displayArtist ? (
                      <Text style={[playerType.text, styles.artist]}>
                        {displayArtist}
                      </Text>
                    ) : null}
                    {!!designPreview && <PremiumPreviewBadge />}
                    {livePreview && (
                      <PremiumPreviewBadge seconds={livePreview.previewSeconds} />
                    )}
                  </View>
                  <IconButton
                    label={
                      favorite || designPreview
                        ? 'Remove from Favorites'
                        : 'Add to Favorites'
                    }
                    artwork={require('../assets/heart.png')}
                    selectedArtwork={require('../../catalogDetails/assets/heart-solid.png')}
                    width={24}
                    selected={favorite || !!designPreview}
                    onPress={designPreview ? undefined : onFavorite}
                  />
                </View>
              </SwipeToSkip>
              <PlayerProgress
                onError={showError}
                previewPosition={
                  designPreview === 'playing'
                    ? 18
                    : designPreview === 'ended'
                    ? 30
                    : undefined
                }
              />
              <View style={styles.playerTransport}>
                <Transport
                  {...transport}
                  previewState={designPreview}
                  shuffled={!!designPreview || transport.shuffled}
                  repeat={designPreview ? RepeatMode.Off : transport.repeat}
                />
              </View>
            </ScrollView>
            {page === 'player' &&
              !designPreview &&
              playback.state === State.Error && (
                <StatusBanner
                  icon={require('../../states/assets/alert.png')}
                  title={
                    track?.title
                      ? `Couldn’t play “${track.title}”`
                      : 'Couldn’t start playback'
                  }
                  message="Try this track again or skip to the next song."
                  busy={retrying}
                  onRetry={retryTrack}
                  style={styles.playbackError}
                />
              )}
            {notice?.kind === 'queue' && (
              <PressableNotice
                text="Added to queue"
                onDismiss={() => setNotice(undefined)}
                onView={() => navigate('queue')}
              />
            )}
            {notice?.kind === 'playlists' && (
              <PlaylistAddedNotice
                playlists={notice.playlists}
                onView={() =>
                  onViewPlaylist(
                    notice.playlists.length === 1
                      ? notice.playlists[0].id
                      : undefined,
                  )
                }
              />
            )}
            <View style={[styles.footer, { paddingBottom: bottom + 5 }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Audio output"
                disabled={!!designPreview}
                onPress={chooseOutput}
                style={styles.output}
              >
                <Image
                  source={require('../assets/headphones.png')}
                  style={styles.headphones}
                  accessible={false}
                />
                <Text style={[playerType.caption, styles.outputLabel]}>
                  Audio output
                </Text>
              </Pressable>
              <IconButton
                label="Share"
                artwork={require('../assets/share.png')}
                width={22}
                onPress={track && !designPreview ? shareTrack : undefined}
              />
              <IconButton
                label="Open queue"
                artwork={require('../assets/queue.png')}
                width={22}
                onPress={designPreview ? undefined : () => navigate('queue')}
              />
            </View>
          </View>
        )}
        {showEnded && (
          <PreviewEndedSheet
            track={
              livePreview
                ? {
                    title: livePreview.title ?? '',
                    subtitle: livePreview.artist ?? '',
                    artwork: livePreview.artwork
                      ? { uri: livePreview.artwork }
                      : placeholderArtwork,
                  }
                : featuredRelease
            }
            bottomInset={bottom}
            onClose={() => setDismissedPreview(previewId)}
          />
        )}
        {editingPlaylists && playlistSong && (
          <PlayerPlaylistSheet
            song={playlistSong}
            bottomInset={bottom}
            creating={page === 'newPlaylist'}
            onStartCreating={() => navigate('newPlaylist')}
            onCancel={goBack}
            onFinish={destinations => {
              navigate('player');
              if (destinations.length)
                setNotice({ kind: 'playlists', playlists: destinations });
            }}
          />
        )}
        {page === 'options' && track && (
          <TrackOptions
            track={track}
            bottomInset={bottom}
            onClose={goBack}
            onAppend={appendTrack}
            onAddToPlaylist={
              availableSong
                ? () => {
                    setPlaylistSong(availableSong);
                    navigate('playlists');
                  }
                : undefined
            }
            onArtist={openArtist}
            // Singles have no album to go to.
            onAlbum={
              isCatalogueTrack(track) && !track.albumId ? undefined : openAlbum
            }
            onShare={shareTrack}
            favorite={favorite}
            onFavorite={onFavorite}
          />
        )}
        <Toast bottom={bottom + 66} />
      </View>
    </Modal>
  );
}

function PressableNotice({
  text,
  onDismiss,
  onView,
}: {
  text: string;
  onDismiss: () => void;
  onView: () => void;
}) {
  return (
    <View accessibilityLiveRegion="polite" style={styles.notice}>
      <Text style={playerType.text}>{text}</Text>
      <Text
        accessibilityRole="button"
        onPress={onView}
        style={[playerType.text, styles.outputLabel]}
      >
        View
      </Text>
      <Text
        accessibilityRole="button"
        onPress={onDismiss}
        style={playerType.caption}
      >
        Dismiss
      </Text>
    </View>
  );
}

// The design tints dark covers by 30% and light covers by 58%, so white text
// stays readable. Capping how bright the blurred cover can get does that without
// having to measure it: dark colours pass through, and white ends up at 58%.
// Android before 10 cannot blend, so it uses the darker tint for every cover.
const canBlend = Platform.OS !== 'android' || Number(Platform.Version) >= 29;
const BACKDROP_BLUR = 35;

function PlayerBackdrop({ artwork }: { artwork?: string }) {
  // On Android the screen grows after it opens, and the gradient keeps the size
  // it was first drawn at. Drawing it again for each size covers the bottom.
  const [size, setSize] = useState({ width: 0, height: 0 });
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, styles.backdropGroup]}
      onLayout={({ nativeEvent: { layout } }) =>
        setSize({ width: layout.width, height: layout.height })
      }
    >
      {artwork && (
        <Image
          source={{ uri: artwork }}
          resizeMode="cover"
          blurRadius={BACKDROP_BLUR}
          style={styles.backdrop}
          accessible={false}
        />
      )}
      {canBlend && <View style={[StyleSheet.absoluteFill, styles.lightCap]} />}
      <View
        style={[
          StyleSheet.absoluteFill,
          canBlend ? styles.tint : styles.darkTint,
        ]}
      />
      <Svg
        key={`${size.width}x${size.height}`}
        width={size.width}
        height={size.height}
        style={styles.gradient}
      >
        <Defs>
          <LinearGradient id="player-readability" x1="0" y1="0" x2="0" y2="1">
            <Stop offset={0} stopColor="#000" stopOpacity={0.05} />
            <Stop offset={0.5} stopColor="#000" stopOpacity={0.25} />
            <Stop offset={0.78} stopColor="#000" stopOpacity={0.7} />
            <Stop offset={1} stopColor="#000" stopOpacity={0.9} />
          </LinearGradient>
        </Defs>
        <Rect
          width={size.width}
          height={size.height}
          fill="url(#player-readability)"
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  playbackError: {
    position: 'absolute',
    top: 54,
    left: 16,
    right: 16,
    zIndex: 1,
  },
  screen: { flex: 1, backgroundColor: colors.background },
  contentScreen: { flex: 1 },
  backdrop: { width: '100%', height: '100%' },
  gradient: { position: 'absolute', top: 0, left: 0 },
  backdropGroup: { isolation: 'isolate' },
  // 60% white, then the 30% tint: 0.6 x 0.7 = 0.42.
  lightCap: { backgroundColor: '#999', mixBlendMode: 'darken' },
  tint: { backgroundColor: 'rgba(0, 0, 0, 0.3)' },
  darkTint: { backgroundColor: 'rgba(0, 0, 0, 0.58)' },
  topBar: {
    paddingHorizontal: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  context: { flex: 1, alignItems: 'center', gap: 3 },
  white: { color: colors.text },
  content: {
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 10,
    width: '100%',
    maxWidth: 540,
    alignSelf: 'center',
  },
  artwork: {
    alignSelf: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.55,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    marginBottom: 38,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  titleText: { flex: 1, gap: 3 },
  artist: { color: colors.textMuted },
  playerTransport: { marginTop: 16 },
  footer: {
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  output: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 8,
  },
  headphones: { width: 18, height: 18 },
  outputLabel: { color: colors.primary },
  queueControls: {
    borderTopWidth: 1,
    borderColor: colors.cardBorder,
    backgroundColor: colors.surface,
    paddingTop: 6,
    gap: 5,
    paddingHorizontal: 24,
  },
  notice: {
    marginHorizontal: 24,
    marginBottom: 4,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
