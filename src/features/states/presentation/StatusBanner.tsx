import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { colors, radius } from '../../../theme';
import { detailType } from '../../catalogDetails/presentation/DetailControls';

type Props = {
  icon: ImageSourcePropType;
  title: string;
  message: string;
  onRetry: () => void;
  busy?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function StatusBanner({
  icon,
  title,
  message,
  onRetry,
  busy,
  style,
}: Props) {
  return (
    <View style={[styles.banner, style]}>
      <Image source={icon} style={styles.icon} accessible={false} />
      <View style={styles.copy} accessibilityLiveRegion="polite">
        <Text accessibilityRole="alert" style={detailType.strong}>
          {title}
        </Text>
        <Text style={detailType.caption}>{message}</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Retry"
        accessibilityState={{ disabled: busy, busy }}
        disabled={busy}
        onPress={onRetry}
        style={styles.action}
      >
        <Text style={[detailType.callout, styles.retry]}>Retry</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    minHeight: 70,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    borderRadius: radius.xl,
    backgroundColor: colors.elevated,
  },
  icon: { width: 24, height: 24 },
  copy: { flex: 1, gap: 2 },
  action: {
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  retry: { color: colors.primary },
});
