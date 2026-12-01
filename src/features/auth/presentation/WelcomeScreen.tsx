import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, {
  Defs,
  LinearGradient,
  Mask,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { colors, gradient, radius } from '../../../theme';
import { catalogArtwork as art } from '../../../catalog/artwork/catalogArtwork';
import { AuthButton } from './AuthControls';
import { type } from './authStyles';

const columns = [
  {
    offset: -60,
    covers: [
      art.sevenTrumpets,
      art.stillStanding,
      art.blessedFiReal,
      require('../../../catalog/artwork/cover-04.jpg'),
    ],
  },
  {
    offset: -126,
    covers: [
      art.zari,
      art.loveDontRun,
      art.kingdomAfterDark,
      art.chosenAndRoyal,
    ],
  },
  {
    offset: -36,
    covers: [
      art.blessingsOnMe,
      art.gospelWorship,
      art.sevenTrumpets,
      art.stillStanding,
    ],
  },
];

export function WelcomeScreen({ onSignIn }: { onSignIn: () => void }) {
  const insets = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const tileSize = Math.max(120, (Math.min(width, 480) + 30) / 3);
  const titleSize = Math.min(40, (width - 48) / 8);
  const gradientTitleSize = Math.min(titleSize * fontScale, (width - 48) / 6.1);

  return (
    <View style={styles.screen}>
      <View
        style={styles.artwork}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <View style={styles.wall}>
          {columns.map(column => (
            <View
              key={column.offset}
              style={[styles.column, { top: column.offset }]}
            >
              {column.covers.map((cover, index) => (
                <Image
                  key={index}
                  source={cover}
                  style={[styles.cover, { width: tileSize, height: tileSize }]}
                />
              ))}
            </View>
          ))}
        </View>
        <Svg width="100%" height={height} style={styles.overlay}>
          <Defs>
            <LinearGradient id="artworkScrim" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="black" stopOpacity={0.1} />
              <Stop offset="0.18" stopColor="black" stopOpacity={0.35} />
              <Stop offset="0.36" stopColor="black" stopOpacity={0.92} />
              <Stop offset="0.44" stopColor="black" />
              <Stop offset="1" stopColor="black" />
            </LinearGradient>
            <LinearGradient id="statusScrim" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="black" stopOpacity={0.92} />
              <Stop offset="0.5" stopColor="black" stopOpacity={0.6} />
              <Stop offset="1" stopColor="black" stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#artworkScrim)" />
          <Rect width="100%" height={140} fill="url(#statusScrim)" />
        </Svg>
        <Image
          source={require('../assets/glow-welcome.png')}
          style={[styles.glow, { top: height * (210 / 844) }]}
        />
      </View>
      <ScrollView
        automaticallyAdjustContentInsets={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          {
            paddingBottom: insets.bottom + 10,
            paddingTop: Math.max(255, height * 0.43),
          },
        ]}
      >
        <View style={styles.brand}>
          <Image
            source={require('../assets/logo.png')}
            style={styles.logo}
            accessible={false}
          />
          <Text style={styles.brandName}>Revive Soul Music</Text>
        </View>
        <View
          accessible
          accessibilityRole="header"
          accessibilityLabel="Music you want. Not the junk."
          style={styles.headline}
        >
          <Text
            style={[
              styles.title,
              { fontSize: titleSize, lineHeight: titleSize * 1.15 },
            ]}
          >
            Music you want.
          </Text>
          <Svg
            width={gradientTitleSize * 6.1}
            height={gradientTitleSize * 1.15}
          >
            <Defs>
              <LinearGradient id="headlineGradient" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor={gradient.headline[0]} />
                <Stop offset="1" stopColor={gradient.headline[1]} />
              </LinearGradient>
              <Mask id="headlineMask">
                <SvgText
                  x={0}
                  y={gradientTitleSize}
                  fontFamily="Inter"
                  fontWeight="bold"
                  fontSize={gradientTitleSize}
                  letterSpacing={-0.8}
                  fill="white"
                >
                  Not the junk.
                </SvgText>
              </Mask>
            </Defs>
            <Rect
              width="100%"
              height="100%"
              fill="url(#headlineGradient)"
              mask="url(#headlineMask)"
            />
          </Svg>
        </View>
        <Text style={[type.body, styles.description]}>
          Sign in with your Revive Soul Music account to start listening.
        </Text>
        <AuthButton label="Sign in" onPress={onSignIn} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  artwork: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  wall: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    gap: 12,
  },
  column: { gap: 12 },
  cover: { borderRadius: radius.lg },
  overlay: { position: 'absolute', top: 0, left: 0 },
  glow: {
    position: 'absolute',
    left: '50%',
    width: 540,
    height: 400,
    marginLeft: -270,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: 24,
    alignSelf: 'center',
    maxWidth: 480,
    width: '100%',
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 28,
  },
  logo: { width: 44, height: 44, borderRadius: radius.lg },
  brandName: {
    ...type.strong,
    fontSize: 17,
    lineHeight: 22,
    flexShrink: 1,
    letterSpacing: -0.085,
  },
  headline: { marginBottom: 14 },
  title: { color: colors.text, fontFamily: 'Inter-Bold', letterSpacing: -0.8 },
  description: { marginBottom: 28 },
});
