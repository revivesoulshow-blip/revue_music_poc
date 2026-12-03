import { Image, StyleSheet, Text, View } from 'react-native';
import { Gradient } from '../../../components/Gradient';
import { colors } from '../../../theme';

export function LaunchScreen() {
  return (
    <View
      style={styles.screen}
      accessible
      accessibilityLabel="Revive Soul Music, loading"
      accessibilityState={{ busy: true }}
    >
      <Image
        source={require('../assets/splash-glow.png')}
        style={styles.glow}
        accessible={false}
      />
      <View style={styles.brand}>
        <Image
          source={require('../../auth/assets/logo.png')}
          style={styles.logo}
          accessible={false}
        />
        <Text style={styles.wordmark}>Revive Soul Music</Text>
      </View>
      <View style={styles.track}>
        <Gradient
          colors={['#fbbf24', '#f97316']}
          style={styles.indicator}
          radius={2}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, overflow: 'hidden' },
  glow: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    width: 600,
    height: 600,
    marginLeft: -300,
    marginTop: -300,
  },
  brand: {
    position: 'absolute',
    left: 16,
    right: 16,
    top: '50%',
    marginTop: -114,
    alignItems: 'center',
    gap: 20,
  },
  logo: { width: 120, height: 120, borderRadius: 28 },
  wordmark: {
    fontFamily: 'Inter-Bold',
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.22,
    color: colors.text,
    textAlign: 'center',
  },
  track: {
    position: 'absolute',
    left: '50%',
    top: '86%',
    marginLeft: -60,
    width: 120,
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  indicator: { width: 48, height: 3 },
});
