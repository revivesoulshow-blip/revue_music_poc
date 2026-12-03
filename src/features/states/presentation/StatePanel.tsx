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
  action?: { title: string; run: () => void; primary?: boolean };
  secondary?: { title: string; run: () => void };
  style?: StyleProp<ViewStyle>;
};

export function StatePanel({
  icon,
  title,
  message,
  action,
  secondary,
  style,
}: Props) {
  return (
    <View style={[styles.content, style]}>
      <View style={styles.icon}>
        <Image source={icon} style={styles.glyph} accessible={false} />
      </View>
      <Text
        accessibilityRole="header"
        style={[detailType.heading, styles.title]}
      >
        {title}
      </Text>
      <Text style={[detailType.body, styles.message]}>{message}</Text>
      {action && (
        <Pressable
          accessibilityRole="button"
          onPress={action.run}
          style={[styles.button, action.primary && styles.primary]}
        >
          <Text
            style={[detailType.strong, action.primary && styles.primaryLabel]}
          >
            {action.title}
          </Text>
        </Pressable>
      )}
      {secondary && (
        <Pressable
          accessibilityRole="button"
          onPress={secondary.run}
          style={styles.secondary}
        >
          <Text style={[detailType.strong, styles.secondaryLabel]}>
            {secondary.title}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { alignItems: 'center' },
  icon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  glyph: { width: 30, height: 30 },
  title: { textAlign: 'center' },
  message: { color: colors.textMuted, textAlign: 'center', marginTop: 8 },
  button: {
    width: '100%',
    maxWidth: 220,
    minHeight: 52,
    borderRadius: radius.lg,
    paddingHorizontal: 12,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.elevated,
    marginTop: 22,
  },
  primary: { backgroundColor: colors.primary },
  primaryLabel: { color: colors.onPrimary },
  secondary: {
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2,
  },
  secondaryLabel: { color: colors.textMuted },
});
