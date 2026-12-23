import {
  Image,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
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
  busy?: boolean;
};

export function ResetScreen({
  email,
  setEmail,
  onSubmit,
  onBack,
  emailError,
  requestError,
  busy,
}: ResetProps) {
  return (
    <AuthLayout onBack={onBack} footerPadding={0} busy={busy}>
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
        <AuthButton label="Send reset link" onPress={onSubmit} busy={busy} />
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

type VerifyProps = {
  email: string;
  code: string;
  setCode: (value: string) => void;
  onSubmit: () => void;
  onResend: () => void;
  onBack: () => void;
  codeError?: string;
  // On the page, because the keyboard covers the usual message at the bottom.
  codeSent?: boolean;
  requestError?: string;
  busy?: boolean;
  resending?: boolean;
};

export function VerifyEmailScreen({
  email,
  code,
  setCode,
  onSubmit,
  onResend,
  onBack,
  codeError,
  codeSent,
  requestError,
  busy,
  resending,
}: VerifyProps) {
  const waiting = busy || resending;
  return (
    <AuthLayout onBack={onBack} footerPadding={0} busy={busy}>
      <Text accessibilityRole="header" style={type.title}>
        Verify your email
      </Text>
      <Text style={[type.body, styles.intro]}>
        Enter the six-digit code from the latest email we sent to {email}. Each
        code works for 10 minutes.
      </Text>
      <AuthField
        kind="code"
        value={code}
        onChangeText={setCode}
        onSubmit={onSubmit}
        error={codeError}
        busy={busy}
      />
      <View style={styles.send}>
        <AuthButton
          label="Verify and sign in"
          onPress={onSubmit}
          busy={busy}
          disabled={resending}
        />
      </View>
      {requestError && (
        <View style={styles.message}>
          <AuthError>{requestError}</AuthError>
        </View>
      )}
      <View style={[styles.inline, styles.resendCode]}>
        <Text style={[type.callout, styles.resendPrompt]}>Didn’t get it?</Text>
        <Pressable
          accessibilityRole="button"
          // Without a label, Android keeps saying "busy" after it has finished.
          accessibilityLabel={resending ? 'Sending' : 'Send a new code'}
          accessibilityState={{ disabled: waiting, busy: resending }}
          disabled={waiting}
          onPress={onResend}
          hitSlop={10}
        >
          <Text style={[type.callout, styles.link, styles.medium]}>
            {resending ? 'Sending…' : 'Send a new code'}
          </Text>
        </Pressable>
      </View>
      {codeSent && !resending && (
        <Text
          accessibilityLiveRegion="polite"
          style={[type.caption, styles.codeSent]}
        >
          A new code is on its way.
        </Text>
      )}
    </AuthLayout>
  );
}

type SentProps = {
  email: string;
  onBack: () => void;
  onResend: () => void;
  resending?: boolean;
  onSignIn: () => void;
};

// iOS opens the Mail app's inbox. Android has no standard link to an inbox,
// so the button is iOS only.
const openMail =
  Platform.OS === 'ios'
    ? () => Linking.openURL('message://').catch(() => {})
    : undefined;

// The reset finishes on revivesoulmusic.com (handoff B9): the app only sends
// the email.
export function ResetSentScreen({
  email,
  onBack,
  onResend,
  resending,
  onSignIn,
}: SentProps) {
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
          If {email} has a Revive Soul Music account, we’ve sent it a reset
          link. Open the link to set a new password on revivesoulmusic.com, then
          sign in here.
        </Text>
      </View>
      <View style={styles.spacer} />
      <View style={styles.actions}>
        {openMail && <AuthButton label="Open email app" onPress={openMail} />}
        <View style={styles.inline}>
          <Text style={[type.callout, styles.resendPrompt]}>
            Didn’t get it?
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: resending }}
            disabled={resending}
            onPress={onResend}
            hitSlop={8}
          >
            <Text style={[type.callout, styles.link, styles.medium]}>
              Resend link
            </Text>
          </Pressable>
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
  resendCode: { marginTop: 24 },
  codeSent: { marginTop: 10, textAlign: 'center' },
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
  actions: { gap: 14, alignItems: 'center' },
  resendPrompt: { color: authColors.footer },
  backToSignIn: { color: colors.textMuted },
});
