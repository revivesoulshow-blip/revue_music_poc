import type { ReactNode } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius } from '../../../theme';
import { topGlow } from '../../../catalog/artwork/catalogArtwork';

type Props = {
  children: ReactNode;
  onBack: () => void;
  busy?: boolean;
  inbox?: boolean;
  footerPadding?: number;
};

export function AuthLayout({
  children,
  onBack,
  busy,
  inbox,
  footerPadding = 28,
}: Props) {
  const insets = useSafeAreaInsets();
  const glow = inbox ? require('../assets/glow-inbox.png') : topGlow;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.screen}
    >
      <Image
        source={glow}
        style={[styles.glow, inbox ? styles.inboxGlow : styles.formGlow]}
        accessible={false}
      />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustContentInsets={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 2,
            paddingBottom: insets.bottom + footerPadding,
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          accessibilityState={{ disabled: busy }}
          disabled={busy}
          onPress={onBack}
          style={styles.back}
        >
          <Image
            source={require('../assets/back.png')}
            style={styles.chevron}
            accessible={false}
          />
        </Pressable>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.background, flex: 1, overflow: 'hidden' },
  content: {
    flexGrow: 1,
    alignSelf: 'center',
    width: '100%',
    maxWidth: 480,
    paddingHorizontal: 24,
  },
  back: {
    marginLeft: -6,
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  chevron: { width: 22, height: 22 },
  glow: { position: 'absolute', left: '50%' },
  formGlow: { top: -270, width: 660, height: 500, marginLeft: -330 },
  inboxGlow: { top: 60, width: 600, height: 520, marginLeft: -300 },
});
