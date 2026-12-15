import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Cover } from '../../../catalog/catalogTypes';
import { colors, radius } from '../../../theme';
import { playerType } from './PlayerControls';

export type PlayerDesignPreview = 'playing' | 'ended';

export function PremiumPreviewBadge({ seconds = 30 }: { seconds?: number }) {
  return (
    <View style={styles.badgeRow}>
      <View style={styles.badge}>
        <Image
          source={require('../assets/premium-lock.png')}
          style={styles.badgeIcon}
          accessible={false}
        />
        <Text style={[playerType.overline, styles.badgeLabel]}>PREMIUM</Text>
      </View>
      <Text style={playerType.caption}>{seconds}-second preview</Text>
    </View>
  );
}

export function PreviewEndedSheet({
  track,
  bottomInset,
  onClose,
}: {
  track: Cover;
  bottomInset: number;
  onClose: () => void;
}) {
  return (
    <View style={styles.overlay} accessibilityViewIsModal>
      <View style={[styles.sheet, { paddingBottom: bottomInset + 24 }]}>
        <View style={styles.handle} />
        <View style={styles.cover}>
          <Image
            source={track.artwork}
            style={styles.artwork}
            accessible={false}
          />
          <View style={styles.lockDisc}>
            <Image
              source={require('../assets/preview-lock.png')}
              style={styles.lock}
              accessible={false}
            />
          </View>
        </View>
        <Text accessibilityRole="header" style={playerType.heading}>
          Preview ended
        </Text>
        <Text style={[playerType.text, styles.message]}>
          {track.title} by {track.subtitle} is available to Premium members.
          Your account has Standard access.
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={onClose}
          style={styles.close}
        >
          <Text style={[playerType.title, styles.closeLabel]}>Not now</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.sm,
    backgroundColor: colors.primaryTint,
  },
  badgeIcon: { width: 12, height: 12 },
  badgeLabel: { color: colors.primaryLight },
  overlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.58)',
  },
  sheet: {
    paddingTop: 10,
    paddingHorizontal: 24,
    alignItems: 'center',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    backgroundColor: colors.card,
  },
  handle: {
    width: 36,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#63636b',
    marginBottom: 24,
  },
  cover: {
    width: 120,
    height: 120,
    marginBottom: 20,
    borderRadius: radius.lg,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  artwork: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  lockDisc: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  lock: { width: 22, height: 22 },
  message: { marginTop: 8, color: colors.textMuted, textAlign: 'center' },
  close: {
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
    borderRadius: radius.lg,
    backgroundColor: colors.elevated,
    marginTop: 28,
  },
  closeLabel: { fontSize: 15, lineHeight: 20 },
});
