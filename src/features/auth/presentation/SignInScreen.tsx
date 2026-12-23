import { useLinks } from '../../../links';
import { useRef, type ComponentRef } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors } from '../../../theme';
import { AuthButton, AuthError, AuthField } from './AuthControls';
import { AuthLayout } from './AuthLayout';
import { type } from './authStyles';

type Props = {
  email: string;
  password: string;
  setEmail: (value: string) => void;
  setPassword: (value: string) => void;
  onSubmit: () => void;
  onForgot: () => void;
  onBack: () => void;
  emailError?: string;
  passwordError?: string;
  requestError?: string;
  busy: boolean;
};

export function SignInScreen({
  email,
  password,
  setEmail,
  setPassword,
  onSubmit,
  onForgot,
  onBack,
  emailError,
  passwordError,
  requestError,
  busy,
}: Props) {
  const links = useLinks();
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null);

  return (
    <AuthLayout onBack={onBack} busy={busy}>
      <Text accessibilityRole="header" style={type.title}>
        Welcome back
      </Text>
      <Text style={[type.body, styles.intro]}>
        Use your Revive Soul Music email and password.
      </Text>
      <AuthField
        kind="email"
        value={email}
        onChangeText={setEmail}
        onSubmit={() => passwordInput.current?.focus()}
        next
        error={emailError}
        busy={busy}
      />
      <View style={styles.password}>
        <AuthField
          kind="password"
          value={password}
          onChangeText={setPassword}
          onSubmit={onSubmit}
          inputRef={passwordInput}
          error={passwordError}
          busy={busy}
        />
      </View>
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        hitSlop={9}
        onPress={onForgot}
        style={styles.forgot}
      >
        <Text style={[type.callout, styles.link]}>Forgot password?</Text>
      </Pressable>
      <AuthButton label="Sign in" onPress={onSubmit} busy={busy} />
      {requestError && (
        <View style={styles.requestError}>
          <AuthError>{requestError}</AuthError>
        </View>
      )}
      <Text style={[type.caption, styles.hint]}>
        If you joined with Google or Facebook, use the website to manage your
        sign-in.
      </Text>
      <View style={styles.spacer} />
      <View style={styles.legal}>
        {(
          [
            ['Terms of Service', 'terms'],
            ['Privacy Policy', 'privacy'],
          ] as const
        ).map(([label, page]) => (
          <Pressable
            key={label}
            accessibilityRole="link"
            hitSlop={8}
            onPress={() => links.openPage(page)}
          >
            <Text style={[type.caption, styles.footer]}>{label}</Text>
          </Pressable>
        ))}
      </View>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  intro: { marginTop: 8, marginBottom: 28 },
  password: { marginTop: 20 },
  forgot: { alignSelf: 'flex-end', marginTop: 14, marginBottom: 24 },
  link: { color: colors.primary },
  requestError: { marginTop: 14 },
  hint: {
    marginTop: 20,
    textAlign: 'center',
    color: colors.textMuted,
    lineHeight: 22,
  },
  spacer: { flexGrow: 1, minHeight: 28 },
  legal: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 12,
  },
  footer: { textAlign: 'center' },
});
