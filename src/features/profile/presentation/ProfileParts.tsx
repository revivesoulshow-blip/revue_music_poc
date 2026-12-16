import type { ReactNode } from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from 'react-native';
import { MemberPhoto } from '../../../components/MemberPhoto';
import { Gradient } from '../../../components/Gradient';
import { colors, gradient, radius } from '../../../theme';

export const profileType = StyleSheet.create({
  title: {
    color: colors.text,
    fontFamily: 'Inter-Bold',
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.42,
  },
  heading: {
    color: colors.text,
    fontFamily: 'Inter-Bold',
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.22,
  },
  headline: {
    color: colors.text,
    fontFamily: 'Inter-SemiBold',
    fontSize: 17,
    lineHeight: 22,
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
  caption: {
    color: colors.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 13,
    lineHeight: 18,
  },
  callout: {
    color: colors.textMuted,
    fontFamily: 'Inter-Medium',
    fontSize: 14,
    lineHeight: 20,
  },
  overline: {
    color: colors.textMuted,
    fontFamily: 'Inter-SemiBold',
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.88,
  },
  amber: { color: colors.primary },
  muted: { color: colors.textMuted },
});

export function ProfileHeader({
  title,
  onBack,
  right,
}: {
  title: string;
  onBack: () => void;
  right?: ReactNode;
}) {
  return (
    <View style={styles.header}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back to Profile"
        onPress={onBack}
        style={styles.back}
      >
        <Image
          source={require('../../library/assets/back.png')}
          style={styles.backIcon}
          accessible={false}
        />
      </Pressable>
      <Text
        accessibilityRole="header"
        style={[profileType.headline, styles.headerTitle]}
      >
        {title}
      </Text>
      <View style={styles.headerEnd}>{right}</View>
    </View>
  );
}

export function ProfileAvatar({
  initials,
  photoUrl,
  premium,
  large,
}: {
  initials: string;
  photoUrl?: string;
  premium?: boolean;
  large?: boolean;
}) {
  const size = large ? 104 : 72;
  return (
    <View
      style={[
        styles.avatar,
        { width: size, height: size },
        premium && styles.premiumAvatar,
      ]}
    >
      <Text
        style={[
          profileType.heading,
          profileType.amber,
          large && styles.largeInitials,
        ]}
      >
        {initials}
      </Text>
      <MemberPhoto uri={photoUrl} />
    </View>
  );
}

export function MembershipMark({
  premium,
  large,
}: {
  premium?: boolean;
  large?: boolean;
}) {
  const size = large ? 48 : 44;
  if (premium)
    return (
      <Gradient
        colors={gradient.headline}
        radius={radius.lg}
        style={[styles.mark, { width: size, height: size }]}
      >
        <Image
          source={
            large
              ? require('../assets/membership-large.png')
              : require('../assets/membership.png')
          }
          style={large ? styles.markLarge : styles.markIcon}
          accessible={false}
        />
      </Gradient>
    );
  return (
    <View
      style={[styles.mark, styles.plainMark, { width: size, height: size }]}
    >
      <Image
        source={require('../assets/standard.png')}
        style={styles.markIcon}
        accessible={false}
      />
    </View>
  );
}

export function SettingsGroup({
  title,
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.group}>
      {title && (
        <Text accessibilityRole="header" style={profileType.overline}>
          {title}
        </Text>
      )}
      <View style={styles.groupCard}>{children}</View>
    </View>
  );
}

export function SettingsRow({
  label,
  icon,
  access,
  dangerous,
  onPress,
  accessory,
  last,
}: {
  label: string;
  icon?: ImageSourcePropType;
  access?: 'external' | 'chevron';
  dangerous?: boolean;
  onPress?: () => void;
  accessory?: ReactNode;
  last?: boolean;
}) {
  const inner = (
    <>
      {icon && (
        <View style={[styles.rowIcon, dangerous && styles.dangerIcon]}>
          <Image source={icon} style={styles.rowGlyph} accessible={false} />
        </View>
      )}
      <View
        style={[
          styles.rowBody,
          !last && styles.separator,
          !icon && styles.noIcon,
        ]}
      >
        <Text
          style={[
            profileType.body,
            styles.rowLabel,
            dangerous && styles.dangerText,
          ]}
        >
          {label}
        </Text>
        {accessory ??
          (access === 'external' ? (
            <Image
              source={require('../assets/external.png')}
              style={styles.external}
              accessible={false}
            />
          ) : (
            <Image
              source={require('../../search/assets/recent-chevron.png')}
              style={styles.chevron}
              accessible={false}
            />
          ))}
      </View>
    </>
  );
  return accessory ? (
    <View style={styles.row}>{inner}</View>
  ) : (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !onPress }}
      disabled={!onPress}
      onPress={onPress}
      style={styles.row}
    >
      {inner}
    </Pressable>
  );
}

export function ProfileButton({
  label,
  onPress,
  flavor = 'primary',
  disabled,
}: {
  label: string;
  onPress?: () => void;
  flavor?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
}) {
  const unavailable = !onPress || disabled;
  return (
    <Pressable
      disabled={unavailable}
      accessibilityRole="button"
      accessibilityState={{ disabled: unavailable }}
      onPress={onPress}
      style={[
        styles.button,
        flavor === 'secondary' && styles.plainMark,
        flavor === 'danger' && styles.dangerButton,
        unavailable && styles.disabledButton,
      ]}
    >
      <Text
        style={[profileType.strong, flavor === 'primary' && styles.onPrimary]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 16,
    minHeight: 44,
  },
  headerEnd: { minWidth: 44, alignItems: 'flex-end' },
  headerTitle: { flex: 1, textAlign: 'center', paddingHorizontal: 8 },
  back: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
  },
  backIcon: { width: 24, height: 24 },
  avatar: {
    overflow: 'hidden',
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryTint,
    borderWidth: 1,
    borderColor: '#63636b',
  },
  premiumAvatar: { borderWidth: 2, borderColor: colors.primary },
  largeInitials: { fontSize: 28, lineHeight: 34 },
  mark: { alignItems: 'center', justifyContent: 'center' },
  markIcon: { width: 22, height: 22 },
  markLarge: { width: 24, height: 24 },
  plainMark: { borderRadius: radius.lg, backgroundColor: colors.elevated },
  group: { gap: 8, marginTop: 20 },
  groupCard: {
    borderRadius: radius.xl,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 16,
    gap: 14,
    minHeight: 54,
  },
  rowIcon: {
    width: 30,
    height: 30,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.elevated,
  },
  rowGlyph: { width: 17, height: 17 },
  rowBody: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingRight: 16,
    minHeight: 54,
  },
  rowLabel: { flex: 1 },
  noIcon: { marginLeft: 0 },
  separator: { borderBottomWidth: 1, borderBottomColor: colors.cardBorder },
  external: { width: 16, height: 16 },
  chevron: { width: 18, height: 18 },
  dangerIcon: { backgroundColor: 'rgba(239,68,68,0.14)' },
  dangerText: { color: colors.danger },
  button: {
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    minHeight: 52,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  onPrimary: { color: colors.onPrimary },
  dangerButton: { backgroundColor: '#dc2626' },
  disabledButton: { opacity: 0.65 },
});
