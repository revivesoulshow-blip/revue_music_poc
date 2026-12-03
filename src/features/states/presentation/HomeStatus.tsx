import {
  Image,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { colors } from '../../../theme';
import { StatePanel } from './StatePanel';

export function HomeLoading({ top }: { top: number }) {
  return (
    <View
      accessibilityLabel="Loading Home"
      accessible
      accessibilityState={{ busy: true }}
      style={[styles.loading, { paddingTop: top + 8 }]}
    >
      <View style={styles.row}>
        <View style={styles.greeting}>
          <Skeleton style={styles.overline} />
          <Skeleton style={styles.name} />
        </View>
        <Skeleton style={styles.avatar} />
        <Skeleton style={styles.avatar} />
      </View>
      <Skeleton style={styles.hero} />
      <Skeleton style={styles.heading} />
      <View style={styles.releases}>
        {[0, 1].map(item => (
          <View key={item} style={styles.release}>
            <Skeleton style={styles.cover} />
            <Skeleton style={styles.trackTitle} />
            <Skeleton style={styles.artist} />
          </View>
        ))}
      </View>
    </View>
  );
}

function Skeleton({ style }: { style: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.placeholder, style]}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="placeholder" x1="0%" y1="0%" x2="100%" y2="0%">
            <Stop offset="0%" stopColor={colors.card} />
            <Stop offset="50%" stopColor={colors.elevated} />
            <Stop offset="100%" stopColor={colors.card} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#placeholder)" />
      </Svg>
    </View>
  );
}

export function HomeError({
  onRetry,
  onHome,
}: {
  onRetry: () => void;
  onHome: () => void;
}) {
  return (
    <View style={styles.failure}>
      <Image
        source={require('../assets/error-glow.png')}
        resizeMode="stretch"
        style={styles.glow}
        accessible={false}
      />
      <StatePanel
        icon={require('../assets/refresh.png')}
        title="Something went wrong"
        message="We couldn’t load Home playback. Check your connection and try again."
        action={{ title: 'Try again', run: onRetry, primary: true }}
        secondary={{ title: 'Go to Home', run: onHome }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, paddingHorizontal: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  greeting: { flex: 1, gap: 8 },
  placeholder: { backgroundColor: colors.card, overflow: 'hidden' },
  overline: { width: 90, height: 14, borderRadius: 7 },
  name: { width: 140, height: 26, borderRadius: 8 },
  avatar: { width: 44, height: 44, borderRadius: 22 },
  hero: { height: 236, borderRadius: 16, marginTop: 18 },
  heading: {
    width: 160,
    height: 24,
    borderRadius: 6,
    marginTop: 32,
    marginBottom: 14,
  },
  releases: { flexDirection: 'row', gap: 14 },
  release: { flexBasis: 160, flexShrink: 1, gap: 8 },
  cover: { aspectRatio: 1, borderRadius: 12 },
  trackTitle: { width: '75%', height: 14, borderRadius: 6 },
  artist: { width: '50%', height: 12, borderRadius: 6 },
  failure: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingBottom: 75,
    overflow: 'hidden',
  },
  glow: {
    position: 'absolute',
    width: 420,
    height: 300,
    left: '50%',
    top: '50%',
    marginLeft: -210,
    marginTop: -190,
  },
});
