import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import TrackPlayer, {
  useActiveTrack,
  useIsPlaying,
  useProgress,
} from 'react-native-track-player';
import { sampleForUrl } from '../../library/libraryData';
import { useLocalLibrary } from '../../library/LocalLibrary';
import { Artwork } from '../../../components/Artwork';
import { GradientFill } from '../../../components/GradientFill';
import { colors, radius } from '../../../theme';
import { Shade } from '../../../components/CoverBackdrop';
import { type } from './homeStyles';

const tabs = [
  {
    label: 'Home',
    image: require('../assets/tab-home-inactive.png'),
    activeImage: require('../assets/tab-home.png'),
  },
  {
    label: 'Search',
    image: require('../assets/tab-search.png'),
    activeImage: require('../assets/tab-search-active.png'),
  },
  {
    label: 'Library',
    image: require('../assets/tab-library.png'),
    activeImage: require('../assets/tab-library-active.png'),
  },
  {
    label: 'Profile',
    image: require('../assets/tab-profile.png'),
    activeImage: require('../assets/tab-profile-active.png'),
  },
];

export type BrowseTab = 'Home' | 'Search' | 'Library' | 'Profile';

type Props = {
  activeTab: BrowseTab;
  onSearch: () => void;
  onLibrary: () => void;
  onProfile: () => void;
  showMiniPlayer?: boolean;
  bottomInset: number;
  status: 'ready' | 'loading' | 'error';
  onHome: () => void;
  onOpenPlayer: () => void;
  onRetryPlayback: () => void;
};

export function HomeDock({
  bottomInset,
  status,
  activeTab,
  onHome,
  onSearch,
  onLibrary,
  onProfile,
  showMiniPlayer = true,
  onOpenPlayer,
  onRetryPlayback,
}: Props) {
  return (
    <View style={styles.dock} pointerEvents="box-none">
      <Shade
        stops={[
          [0, 0],
          [0.45, 0.85],
          [1, 1],
        ]}
      />
      {showMiniPlayer && status === 'ready' && (
        <HomeMiniPlayer onOpen={onOpenPlayer} />
      )}
      {showMiniPlayer && status === 'loading' && (
        <View style={[styles.mini, styles.feedback]}>
          <ActivityIndicator
            color={colors.primary}
            accessibilityLabel="Loading sample playback"
          />
        </View>
      )}
      {showMiniPlayer && status === 'error' && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Retry sample playback"
          onPress={onRetryPlayback}
          style={[styles.mini, styles.feedback]}
        >
          <Text style={type.caption}>
            Sample playback is unavailable. Retry
          </Text>
        </Pressable>
      )}
      <View
        accessibilityRole="tablist"
        style={[styles.tabBar, { paddingBottom: bottomInset }]}
      >
        {tabs.map(tab => {
          const selected = tab.label === activeTab;
          const action =
            tab.label === 'Home'
              ? onHome
              : tab.label === 'Search'
              ? onSearch
              : tab.label === 'Library'
              ? onLibrary
              : onProfile;
          return (
            <Pressable
              key={tab.label}
              accessibilityRole="tab"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected, disabled: !action }}
              disabled={!action}
              onPress={action}
              style={styles.tab}
            >
              <Image
                source={selected ? tab.activeImage ?? tab.image : tab.image}
                style={styles.tabIcon}
                accessible={false}
              />
              <Text style={[styles.tabLabel, selected && styles.tabSelected]}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function HomeMiniPlayer({ onOpen }: { onOpen: () => void }) {
  const track = useActiveTrack();
  const { data, toggle } = useLocalLibrary();
  const sample = sampleForUrl(track?.url);
  const favorite = !!sample && data.songs.includes(sample.id);
  const { playing, bufferingDuringPlay } = useIsPlaying();
  const { position, duration } = useProgress(1000);
  const playRequested = playing || bufferingDuringPlay;

  async function togglePlayback() {
    try {
      if (playRequested) await TrackPlayer.pause();
      else await TrackPlayer.play();
    } catch {
      Alert.alert(
        'Playback unavailable',
        'The sample track could not be played.',
      );
    }
  }

  if (!track) return null;

  return (
    <View style={styles.mini}>
      <View style={styles.miniRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open player for ${
            track.title ?? 'sample audio'
          }`}
          onPress={onOpen}
          style={styles.track}
        >
          <Artwork
            key={String(track.id)}
            uri={track.artwork}
            size={44}
            radius={radius.md}
          />
          <View style={styles.trackMetadata}>
            <Text numberOfLines={1} style={type.strong}>
              {track.title}
            </Text>
            <Text numberOfLines={1} style={type.caption}>
              {track.artist}
            </Text>
          </View>
        </Pressable>
        <Pressable
          style={styles.favorite}
          accessibilityRole="button"
          accessibilityLabel={
            favorite ? 'Remove from Favorites' : 'Add to Favorites'
          }
          accessibilityState={{ disabled: !sample, selected: favorite }}
          disabled={!sample}
          onPress={() => {
            if (sample) toggle('songs', sample.id);
          }}
        >
          <Image
            source={
              favorite
                ? require('../../library/assets/favorite-row.png')
                : require('../assets/heart.png')
            }
            style={favorite ? styles.favoriteIcon : styles.heart}
            accessible={false}
          />
        </Pressable>
        <Pressable
          hitSlop={4}
          onPress={togglePlayback}
          accessibilityRole="button"
          accessibilityLabel={playRequested ? 'Pause' : 'Play sample track'}
          style={styles.play}
        >
          <Image
            source={
              playRequested
                ? require('../assets/pause.png')
                : require('../assets/play-small.png')
            }
            style={styles.playIcon}
            accessible={false}
          />
        </Pressable>
      </View>
      <View style={styles.progress} pointerEvents="none">
        <GradientFill
          ratio={duration > 0 ? position / duration : 0}
          height={2}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 34 },
  mini: {
    backgroundColor: colors.elevated,
    marginHorizontal: 16,
    marginBottom: 8,
    borderRadius: radius.xl,
    minHeight: 64,
    overflow: 'hidden',
  },
  miniRow: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    gap: 12,
  },
  track: {
    flex: 1,
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  trackMetadata: { flex: 1, gap: 2 },
  favorite: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heart: { width: 22, height: 22 },
  favoriteIcon: { width: 20, height: 20 },
  play: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
  },
  playIcon: { width: 18.182, height: 18.182 },
  progress: { position: 'absolute', bottom: 0, left: 0, right: 0 },
  feedback: { alignItems: 'center', justifyContent: 'center' },
  tabBar: {
    borderTopWidth: 1,
    borderColor: colors.cardBorder,
    backgroundColor: 'rgba(9, 9, 11, 0.94)',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 28,
    paddingTop: 6,
  },
  tab: {
    flex: 1,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
  },
  tabIcon: { width: 24, height: 24 },
  tabLabel: {
    color: '#909099',
    fontFamily: 'Inter-Medium',
    fontSize: 10,
    lineHeight: 12,
  },
  tabSelected: { color: colors.primary },
});
