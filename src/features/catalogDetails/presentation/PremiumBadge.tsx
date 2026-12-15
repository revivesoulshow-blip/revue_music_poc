import { Image, StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '../../../theme';
import { detailType } from './DetailControls';

export function PremiumBadge() {
  return (
    <View style={styles.badge}>
      <Image
        source={require('../../home/assets/lock.png')}
        style={styles.lock}
        accessible={false}
      />
      <Text style={detailType.overline}>PREMIUM</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    backgroundColor: colors.primaryTint,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.sm,
  },
  lock: { width: 12, height: 12 },
});
