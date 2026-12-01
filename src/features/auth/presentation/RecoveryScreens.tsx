import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '../../../theme';
import { AuthButton, AuthError, AuthField } from './AuthControls';
import { AuthLayout } from './AuthLayout';
import { authColors, type } from './authStyles';

type ResetProps = {
  email: string;
  setEmail: (value: string) => void;
  onSubmit: () => void;
  onBack: () => void;
  emailError?: string;
  requestError?: string;
};

export function ResetScreen({
  email,
  setEmail,
  onSubmit,
  onBack,
  emailError,
  requestError,
}: ResetProps) {
  return (
    <AuthLayout onBack={onBack} footerPadding={0}>
      <Text accessibilityRole="header" style={type.title}>
        Reset your password
      </Text>
      <Text style={[type.body, styles.intro]}>
        Enter the email you use for Revive Soul Music and we’ll send you a link
        to set a new password.
      </Text>
      <AuthField
        kind="email"
        value={email}
        onChangeText={setEmail}
        onSubmit={onSubmit}
        error={emailError}
      />
      <View style={styles.send}>
        <AuthButton label="Send reset link" onPress={onSubmit} />
      </View>
      {requestError && (
        <View style={styles.message}>
          <AuthError>{requestError}</AuthError>
        </View>
      )}
      <View style={styles.spacer} />
      <View style={styles.inline}>
        <Text style={type.caption}>Remembered it?</Text>
        <Pressable accessibilityRole="button" hitSlop={10} onPress={onBack}>
          <Text style={[type.caption, styles.link, styles.medium]}>
            Sign in
          </Text>
        </Pressable>
      </View>
    </AuthLayout>
  );
}

type InboxProps = {
  email: string;
  onBack: () => void;
  onSignIn: () => void;
};

export function InboxPreview({ email, onBack, onSignIn }: InboxProps) {
  return (
    <AuthLayout onBack={onBack} inbox footerPadding={24}>
      <View style={styles.inbox}>
        <View style={styles.badge}>
          <Image
            source={require('../assets/mail-inbox.png')}
            style={styles.badgeIcon}
            accessible={false}
          />
        </View>
        <Text accessibilityRole="header" style={[type.title, styles.centered]}>
          Check your inbox
        </Text>
        <Text style={[type.body, styles.inboxDescription]}>
          A reset link would be sent to {email}. Open it on this phone to choose
          a new password.
        </Text>
        <Text style={[type.caption, styles.preview]}>
          Preview only. No email was sent.
        </Text>
      </View>
      <View style={styles.spacer} />
      <View style={styles.actions}>
        <AuthButton label="Open email app" />
        <View style={styles.inline}>
          <Text style={[type.callout, styles.resendPrompt]}>
            Didn’t get it?
          </Text>
          <Text
            accessibilityState={{ disabled: true }}
            style={[type.callout, styles.link, styles.unavailable]}
          >
            Resend link
          </Text>
        </View>
        <Pressable accessibilityRole="button" hitSlop={10} onPress={onSignIn}>
          <Text style={[type.strong, styles.backToSignIn]}>
            Back to sign in
          </Text>
        </Pressable>
      </View>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  intro: { marginTop: 8, marginBottom: 28 },
  send: { marginTop: 28 },
  message: { marginTop: 14 },
  spacer: { flexGrow: 1, minHeight: 32 },
  inline: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: 4,
  },
  link: { color: colors.primary },
  medium: { fontFamily: 'Inter-Medium' },
  inbox: { alignItems: 'center', marginTop: 121 },
  badge: {
    width: 88,
    height: 88,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: authColors.glowBorder,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  badgeIcon: { width: 36, height: 36 },
  centered: { textAlign: 'center' },
  inboxDescription: { marginTop: 10, textAlign: 'center' },
  preview: { marginTop: 12, textAlign: 'center' },
  actions: { gap: 14, alignItems: 'center' },
  resendPrompt: { color: authColors.footer },
  unavailable: { opacity: 0.7, fontFamily: 'Inter-SemiBold' },
  backToSignIn: { color: colors.textMuted },
});
