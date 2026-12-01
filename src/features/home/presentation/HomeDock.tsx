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
import { Artwork } from '../../../components/Artwork';
import { GradientFill } from '../../../components/GradientFill';
import { colors, radius } from '../../../theme';
import { Shade } from './HomeSections';
import { type } from './homeStyles';

const tabs = [
  { label: 'Home', image: require('../assets/tab-home.png') },
  { label: 'Search', image: require('../assets/tab-search.png') },
  { label: 'Library', image: require('../assets/tab-library.png') },
  { label: 'Profile', image: require('../assets/tab-profile.png') },
];

type Props = {
  bottomInset: number;
  status: 'ready' | 'loading' | 'error';
  onHome: () => void;
  onOpenPlayer: () => void;
};

export function HomeDock({ bottomInset, status, onHome, onOpenPlayer }: Props) {
  return (
    <View style={styles.dock} pointerEvents="box-none">
      <Shade
        stops={[
          [0, 0],
          [0.45, 0.85],
          [1, 1],
        ]}
      />
      {status === 'ready' && <HomeMiniPlayer onOpen={onOpenPlayer} />}
      {status === 'loading' && (
        <View style={[styles.mini, styles.feedback]}>
          <ActivityIndicator
            color={colors.primary}
            accessibilityLabel="Loading sample playback"
          />
        </View>
      )}
      {status === 'error' && (
        <View style={[styles.mini, styles.feedback]}>
          <Text accessibilityRole="alert" style={type.caption}>
            Sample playback is unavailable.
          </Text>
        </View>
      )}
      <View
        accessibilityRole="tablist"
        style={[styles.tabBar, { paddingBottom: bottomInset }]}
      >
        {tabs.map(tab => {
          const selected = tab.label === 'Home';
          return (
            <Pressable
              key={tab.label}
              accessibilityRole="tab"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected, disabled: !selected }}
              disabled={!selected}
              onPress={selected ? onHome : undefined}
              style={styles.tab}
            >
              <Image
                source={tab.image}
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
        <View
          style={styles.favorite}
          accessible
          accessibilityRole="button"
          accessibilityLabel="Favorite"
          accessibilityState={{ disabled: true }}
        >
          <Image
            source={require('../assets/heart.png')}
            style={styles.heart}
            accessible={false}
          />
        </View>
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
