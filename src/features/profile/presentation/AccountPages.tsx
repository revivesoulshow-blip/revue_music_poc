import { useEffect, useState } from 'react';
import {
  Image,
  Keyboard,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ImageSourcePropType,
} from 'react-native';
import type { AuthMember } from '../../auth/authGateway';
import { colors, radius } from '../../../theme';
import {
  memberInitials,
  passwordIssue,
  type MembershipState,
} from '../profileModel';
import {
  MembershipMark,
  ProfileAvatar,
  ProfileButton,
  ProfileHeader,
  profileType,
} from './ProfileParts';

export function PersonalDetails({
  member,
  onBack,
}: {
  member: AuthMember;
  onBack: () => void;
}) {
  return (
    <>
      <ProfileHeader
        title="Personal details"
        onBack={onBack}
        right={
          <Text
            accessibilityRole="button"
            accessibilityState={{ disabled: true }}
            style={[profileType.strong, profileType.muted]}
          >
            Save
          </Text>
        }
      />
      <View style={styles.details}>
        <View style={styles.avatarWrap}>
          <ProfileAvatar initials={memberInitials(member)} premium large />
          <View style={styles.cameraBubble}>
            <Image
              source={require('../assets/camera.png')}
              style={styles.camera}
              accessible={false}
            />
          </View>
        </View>
        <Text
          accessibilityRole="button"
          accessibilityState={{ disabled: true }}
          style={[profileType.strong, profileType.amber]}
        >
          Change photo
        </Text>
        <View style={styles.fields}>
          <Text style={profileType.callout}>Full name</Text>
          <View style={styles.field}>
            <Image
              source={require('../assets/person-field.png')}
              style={styles.icon20}
              accessible={false}
            />
            <Text style={profileType.body}>
              {member.fullName || member.firstName || 'Name unavailable'}
            </Text>
          </View>
          <Text style={profileType.caption}>
            Name and photo changes aren’t available in the app yet.
          </Text>
          <View style={styles.email}>
            <Image
              source={require('../assets/email-field.png')}
              style={styles.icon20}
              accessible={false}
            />
            <View style={styles.fieldText}>
              <Text style={profileType.caption}>Email</Text>
              <Text style={[profileType.body, profileType.muted]} selectable>
                {member.email || 'Email unavailable'}
              </Text>
            </View>
          </View>
          <Text style={profileType.caption}>
            Your sign-in email can’t be changed in the app.
          </Text>
        </View>
      </View>
    </>
  );
}

type PasswordProps = {
  onBack: () => void;
  onUpdate?: (current: string, next: string) => Promise<void>;
  onBusy: (busy: boolean) => void;
};

export function PasswordPage({ onBack, onUpdate, onBusy }: PasswordProps) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [notice, setNotice] = useState('');
  const [success, setSuccess] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    onBusy(busy);
    return () => {
      onBusy(false);
    };
  }, [busy, onBusy]);

  async function update() {
    if (busy || !onUpdate) return;
    const issue = passwordIssue(current, next, confirmation);
    setSuccess(false);
    if (issue) {
      setNotice(issue);
      return;
    }
    setBusy(true);
    setNotice('');
    Keyboard.dismiss();
    try {
      await onUpdate(current, next);
      setCurrent('');
      setNext('');
      setConfirmation('');
      setSuccess(true);
      setNotice('Password updated.');
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : 'Could not update your password. Try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <ProfileHeader title="Password" onBack={busy ? () => {} : onBack} />
      <View style={styles.passwordContent}>
        <Text style={profileType.overline}>PASSWORD</Text>
        <PasswordField
          label="Current password"
          value={current}
          onChange={setCurrent}
          busy={busy}
        />
        <PasswordField
          label="New password"
          value={next}
          onChange={setNext}
          busy={busy}
          newPassword
        />
        <PasswordField
          label="Confirm new password"
          value={confirmation}
          onChange={setConfirmation}
          busy={busy}
          newPassword
          placeholder="Re-enter new password"
        />
        <View style={styles.rule}>
          {next.length >= 8 && (
            <Image
              source={require('../assets/password-check.png')}
              style={styles.check}
              accessible={false}
            />
          )}
          <Text style={profileType.caption}>At least 8 characters</Text>
        </View>
        {!!notice && (
          <Text
            accessibilityLiveRegion="polite"
            accessibilityRole={success ? undefined : 'alert'}
            style={[
              profileType.caption,
              success ? styles.success : styles.error,
            ]}
          >
            {notice}
          </Text>
        )}
        <ProfileButton
          label={busy ? 'Updating password…' : 'Update password'}
          disabled={busy || !onUpdate}
          onPress={onUpdate ? update : undefined}
        />
        {!onUpdate && (
          <Text style={profileType.caption}>
            Password updates are unavailable in this preview.
          </Text>
        )}
      </View>
    </>
  );
}

function PasswordField({
  label,
  value,
  onChange,
  busy,
  newPassword,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  busy: boolean;
  newPassword?: boolean;
  placeholder?: string;
}) {
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);
  const lock: ImageSourcePropType = focused
    ? require('../../auth/assets/lock-focus.png')
    : require('../assets/password-lock.png');
  return (
    <View style={styles.passwordField}>
      <Text style={profileType.callout}>{label}</Text>
      <View style={[styles.field, focused && styles.fieldFocused]}>
        <Image source={lock} style={styles.icon20} accessible={false} />
        <TextInput
          accessibilityLabel={label}
          secureTextEntry={!visible}
          autoComplete={newPassword ? 'new-password' : 'current-password'}
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          keyboardAppearance="dark"
          editable={!busy}
          value={value}
          onChangeText={onChange}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          selectionColor={colors.primary}
          style={[profileType.body, styles.input]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${
            visible ? 'Hide' : 'Show'
          } ${label.toLowerCase()}`}
          accessibilityState={{ selected: visible }}
          hitSlop={8}
          onPress={() => setVisible(previous => !previous)}
        >
          <Image
            source={require('../../auth/assets/eye.png')}
            style={styles.icon20}
            accessible={false}
          />
        </Pressable>
      </View>
    </View>
  );
}

export function MembershipPage({
  membership,
  onBack,
}: {
  membership: MembershipState;
  onBack: () => void;
}) {
  const premium = membership === 'premium';
  return (
    <>
      <Image
        source={require('../../library/assets/favorites-glow.png')}
        style={styles.glow}
        accessible={false}
      />
      <ProfileHeader title="Membership" onBack={onBack} />
      <View style={styles.membershipContent}>
        <View style={[styles.plan, premium && styles.premiumPlan]}>
          <View style={styles.planRow}>
            <MembershipMark premium={premium} large />
            <View style={styles.fieldText}>
              <Text style={profileType.heading}>
                {premium
                  ? 'Premium'
                  : membership === 'standard'
                  ? 'Standard'
                  : 'Status unavailable'}
              </Text>
              <Text style={profileType.callout}>Revive Soul Music</Text>
            </View>
            {premium && (
              <Text style={[profileType.caption, styles.active]}>● Active</Text>
            )}
          </View>
          {premium && (
            <View style={styles.planSince}>
              <Text style={[profileType.body, profileType.muted]}>
                Member since
              </Text>
              <Text style={profileType.strong}>14 March 2026</Text>
            </View>
          )}
        </View>
        {premium ? (
          <>
            <Text style={profileType.overline}>INCLUDED WITH PREMIUM</Text>
            {[
              'Every premium track and album',
              'Full catalogue in search and genres',
              'Playlists and favorites synced with the site',
            ].map(perk => (
              <View key={perk} style={styles.perk}>
                <View style={styles.perkIcon}>
                  <Image
                    source={require('../assets/perk-check.png')}
                    style={styles.check}
                    accessible={false}
                  />
                </View>
                <Text style={[profileType.body, styles.fieldText]}>{perk}</Text>
              </View>
            ))}
          </>
        ) : (
          <Text style={profileType.body}>
            {membership === 'standard'
              ? 'Premium-only tracks show a lock.'
              : 'Live membership status isn’t connected in this build.'}
          </Text>
        )}
      </View>
    </>
  );
}

export function DeleteAccountSheet({
  bottom,
  premium,
  onClose,
}: {
  bottom: number;
  premium: boolean;
  onClose: () => void;
}) {
  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close account deletion"
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
        <View
          accessibilityViewIsModal
          style={[styles.sheet, { paddingBottom: bottom + 6 }]}
        >
          <View style={styles.grabber} />
          <View style={styles.deleteIcon}>
            <Image
              source={require('../assets/delete-sheet.png')}
              style={styles.deleteGlyph}
              accessible={false}
            />
          </View>
          <Text
            accessibilityRole="header"
            style={[profileType.heading, styles.center]}
          >
            Delete your account?
          </Text>
          <Text style={[profileType.body, profileType.muted, styles.center]}>
            This permanently deletes your account, playlists, favorites, likes,
            follows and listening history. This can’t be undone.
          </Text>
          {premium && (
            <View style={styles.deleteNote}>
              <Image
                source={require('../assets/sparkles-note.png')}
                style={styles.noteIcon}
                accessible={false}
              />
              <Text style={[profileType.caption, styles.fieldText]}>
                If your subscription can’t be cancelled, your account won’t be
                deleted.
              </Text>
            </View>
          )}
          <Text style={[profileType.caption, styles.center]}>
            Account deletion is unavailable in this build.
          </Text>
          <ProfileButton label="Delete account" flavor="danger" disabled />
          <ProfileButton
            label="Keep my account"
            flavor="secondary"
            onPress={onClose}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  details: {
    alignItems: 'center',
    paddingHorizontal: 24,
    marginTop: 22,
    gap: 10,
  },
  avatarWrap: { position: 'relative' },
  cameraBubble: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  camera: { width: 18, height: 18 },
  fields: { width: '100%', gap: 8, marginTop: 18 },
  field: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radius.lg,
    borderColor: '#63636b',
    backgroundColor: colors.card,
    paddingHorizontal: 16,
    gap: 12,
  },
  fieldFocused: { borderColor: colors.primary, borderWidth: 1.5 },
  icon20: { width: 20, height: 20 },
  fieldText: { flex: 1, gap: 2 },
  email: {
    minHeight: 70,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 16,
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  passwordContent: { paddingHorizontal: 24, marginTop: 20, gap: 12 },
  passwordField: { gap: 8 },
  input: { flex: 1, minHeight: 48, paddingVertical: 6, paddingHorizontal: 0 },
  rule: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  check: { width: 14, height: 14 },
  error: { color: colors.danger },
  success: { color: colors.success },
  glow: {
    position: 'absolute',
    top: -240,
    width: 680,
    height: 540,
    left: '50%',
    marginLeft: -340,
  },
  membershipContent: { paddingHorizontal: 24, marginTop: 20, gap: 12 },
  plan: {
    padding: 16,
    minHeight: 92,
    borderRadius: radius.xl,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  premiumPlan: {
    backgroundColor: 'rgba(245, 158, 11, 0.11)',
    borderColor: 'rgba(245, 158, 11, 0.28)',
  },
  planRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  planSince: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    borderTopWidth: 1,
    borderColor: colors.cardBorder,
    marginTop: 12,
    paddingTop: 12,
    paddingBottom: 12,
  },
  active: {
    color: colors.success,
    backgroundColor: 'rgba(34,197,94,0.14)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  perk: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  perkIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 10,
    paddingHorizontal: 24,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    backgroundColor: colors.card,
    gap: 10,
  },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#63636b',
    marginBottom: 12,
  },
  deleteIcon: {
    alignSelf: 'center',
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(239,68,68,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  deleteGlyph: { width: 30, height: 30 },
  center: { textAlign: 'center' },
  deleteNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 12,
    gap: 10,
    backgroundColor: colors.elevated,
    borderRadius: radius.lg,
  },
  noteIcon: { width: 16, height: 16 },
});
