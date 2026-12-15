import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Cover } from '../../../catalog/catalogTypes';
import { colors, radius } from '../../../theme';

export function PremiumSheet({
  item,
  bottomInset,
  onClose,
}: {
  item: Cover;
  bottomInset: number;
  onClose: () => void;
}) {
  return (
    <Modal animationType="fade" transparent visible onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable
          accessibilityLabel="Close Premium track"
          accessibilityRole="button"
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
        <View
          accessibilityViewIsModal
          style={[styles.sheet, { paddingBottom: bottomInset + 7 }]}
        >
          <View style={styles.grabber} />
          <View style={styles.sheetArtwork}>
            <Image
              source={item.artwork}
              style={styles.sheetCover}
              accessible={false}
            />
            <View style={styles.topPlay}>
              <Image
                source={require('../../search/assets/premium-lock.png')}
                style={styles.sheetLock}
                accessible={false}
              />
            </View>
          </View>
          <Text accessibilityRole="header" style={styles.heading}>
            Premium track
          </Text>
          <Text style={[styles.body, styles.center, styles.sheetText]}>
            {item.title} by {item.subtitle} is available to Premium members.
            Your account has Standard access.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={onClose}
            style={styles.gotIt}
          >
            <Text style={styles.strong}>Got it</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.58)',
  },
  sheet: {
    paddingHorizontal: 24,
    paddingTop: 10,
    alignItems: 'center',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    backgroundColor: colors.card,
  },
  grabber: {
    width: 36,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#63636b',
    marginBottom: 24,
  },
  sheetArtwork: {
    width: 120,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  sheetCover: {
    width: 120,
    height: 120,
    borderRadius: radius.lg,
    position: 'absolute',
  },
  sheetLock: { width: 22, height: 22 },
  sheetText: { marginTop: 8, color: colors.textMuted },
  gotIt: {
    backgroundColor: colors.elevated,
    borderRadius: radius.lg,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
    marginTop: 28,
  },
  topPlay: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.primary,
  },
  heading: {
    color: colors.text,
    fontFamily: 'Inter-Bold',
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.22,
  },
  body: {
    color: colors.text,
    fontFamily: 'Inter-Regular',
    fontSize: 15,
    lineHeight: 22,
  },
  strong: {
    color: colors.text,
    fontFamily: 'Inter-SemiBold',
    fontSize: 15,
    lineHeight: 20,
  },
  center: { textAlign: 'center' },
});
