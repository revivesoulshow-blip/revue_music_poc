import { useState, type ComponentRef, type Ref } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { colors, radius } from '../../../theme';
import { authColors, type } from './authStyles';

type ButtonProps = {
  label: string;
  onPress?: () => void;
  busy?: boolean;
  disabled?: boolean;
};

export function AuthButton({ label, onPress, busy, disabled }: ButtonProps) {
  const unavailable = disabled || !onPress;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy, disabled: busy || unavailable }}
      disabled={busy || unavailable}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        (pressed || unavailable) && styles.dimmed,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={colors.onPrimary} />
      ) : (
        <Text style={[type.strong, styles.buttonLabel]}>{label}</Text>
      )}
    </Pressable>
  );
}

type FieldProps = {
  kind: 'email' | 'password' | 'code';
  value: string;
  onChangeText: (value: string) => void;
  onSubmit: () => void;
  inputRef?: Ref<ComponentRef<typeof TextInput>>;
  next?: boolean;
  error?: string;
  busy?: boolean;
};

export function AuthField({
  kind,
  value,
  onChangeText,
  onSubmit,
  inputRef,
  next,
  error,
  busy,
}: FieldProps) {
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);
  const isPassword = kind === 'password';
  const isCode = kind === 'code';
  const label = isPassword
    ? 'Password'
    : isCode
    ? 'Verification code'
    : 'Email';
  const mail = focused
    ? require('../assets/mail-focus.png')
    : require('../assets/mail.png');
  const lock = error
    ? require('../assets/lock-error.png')
    : require('../assets/lock-focus.png');

  return (
    <View style={styles.fieldGroup}>
      <Text style={type.callout}>{label}</Text>
      <View
        style={[
          styles.field,
          focused && styles.focused,
          error && styles.invalid,
        ]}
      >
        {!isCode && (
          <Image
            source={isPassword ? lock : mail}
            style={styles.icon}
            accessible={false}
          />
        )}
        <TextInput
          ref={inputRef}
          accessibilityLabel={label}
          accessibilityHint={error}
          style={[type.body, styles.input, isCode && styles.code]}
          value={value}
          onChangeText={onChangeText}
          onSubmitEditing={onSubmit}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          secureTextEntry={isPassword && !visible}
          autoComplete={
            isPassword ? 'current-password' : isCode ? 'one-time-code' : 'email'
          }
          autoFocus={isCode}
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          keyboardAppearance="dark"
          keyboardType={
            isPassword ? 'default' : isCode ? 'number-pad' : 'email-address'
          }
          returnKeyType={next ? 'next' : 'go'}
          submitBehavior={next ? 'submit' : 'blurAndSubmit'}
          editable={!busy}
          selectionColor={colors.primary}
          placeholder={
            isPassword
              ? 'Enter your password'
              : isCode
              ? undefined
              : 'you@example.com'
          }
          placeholderTextColor={authColors.footer}
        />
        {isPassword && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={visible ? 'Hide password' : 'Show password'}
            accessibilityState={{ selected: visible }}
            hitSlop={9}
            onPress={() => setVisible(!visible)}
            style={styles.eyeButton}
          >
            <Image
              source={require('../assets/eye.png')}
              style={styles.icon}
              accessible={false}
            />
          </Pressable>
        )}
      </View>
      {error && <AuthError>{error}</AuthError>}
    </View>
  );
}

export function AuthError({ children }: { children: string }) {
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={styles.errorRow}
    >
      <Image
        source={require('../assets/error.png')}
        style={styles.errorIcon}
        accessible={false}
      />
      <Text style={[type.caption, styles.errorText]}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    borderRadius: radius.lg,
    padding: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'stretch',
  },
  buttonLabel: { color: colors.onPrimary, textAlign: 'center' },
  dimmed: { opacity: 0.7 },
  fieldGroup: { gap: 8 },
  field: {
    minHeight: 52,
    paddingHorizontal: 16,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: authColors.border,
    backgroundColor: colors.card,
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  focused: { borderColor: colors.primary, borderWidth: 1.5 },
  invalid: { borderColor: colors.danger, borderWidth: 1.5 },
  input: {
    flex: 1,
    minHeight: 50,
    paddingVertical: 8,
    paddingHorizontal: 0,
    color: colors.text,
  },
  code: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: 8,
    textAlign: 'center',
  },
  icon: { width: 20, height: 20 },
  eyeButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 36,
    minWidth: 20,
  },
  errorRow: { alignItems: 'flex-start', flexDirection: 'row', gap: 6 },
  errorIcon: { width: 14, height: 14, marginTop: 2 },
  errorText: { color: colors.danger, flex: 1 },
});
