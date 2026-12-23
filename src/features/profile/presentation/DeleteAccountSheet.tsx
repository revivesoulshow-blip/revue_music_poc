import { useRef, useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { colors, radius } from '../../../theme';
import { ProfileButton, profileType } from './ProfileParts';

// Covers the points RSM requires (decision D3). RSM's own approved text replaces
// this once they send it. Shown to everyone: a Free member can still have a
// subscription that is being billed.
const NOTES = [
  'If you have an active subscription, we cancel it first. Future billing stops, and paid days left in the current period aren’t refunded.',
  'If your subscription can’t be cancelled, your account won’t be deleted.',
  'We keep the financial and audit records we need to retain, such as purchases and subscription history.',
];

// The first of two confirmations. The second is the system alert, so a stray
// tap can't delete an account.
export function DeleteAccountSheet({
  bottom,
  onDelete,
  onClose,
}: {
  bottom: number;
  onDelete: () => Promise<void>;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const started = useRef(false);
  const [problem, setProblem] = useState('');
  const close = () => {
    if (!started.current) onClose();
  };

  async function remove() {
    if (started.current) return;
    started.current = true;
    setBusy(true);
    setProblem('');
    try {
      // On success the app returns to the Welcome screen.
      await onDelete();
    } catch (error) {
      setProblem(
        error instanceof Error
          ? error.message
          : 'We couldn’t finish deleting your account. Please contact support.',
      );
    } finally {
      started.current = false;
      setBusy(false);
    }
  }

  const confirm = () =>
    Alert.alert(
      'Delete permanently?',
      'Your account can’t be recovered after this.',
      [
        { text: 'Keep my account', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: remove },
      ],
    );

  return (
    <Modal transparent visible animationType="fade" onRequestClose={close}>
      <View style={styles.overlay}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close account deletion"
          onPress={close}
          style={StyleSheet.absoluteFill}
        />
        <View
          accessibilityViewIsModal
          style={[styles.sheet, { paddingBottom: bottom + 6 }]}
        >
          <View style={styles.grabber} />
          <ScrollView
            bounces={false}
            style={styles.scroll}
            contentContainerStyle={styles.details}
          >
            <View style={styles.icon}>
              <Image
                source={require('../assets/delete-sheet.png')}
                style={styles.glyph}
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
              Deleting your account ends your access immediately and removes
              your playlists, favorites and listening history. This can’t be
              undone.
            </Text>
            <View style={styles.note}>
              {NOTES.map(note => (
                <Text key={note} style={profileType.caption}>
                  {note}
                </Text>
              ))}
            </View>
          </ScrollView>
          {!!problem && (
            <Text
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={[profileType.callout, styles.center, styles.problem]}
            >
              {problem}
            </Text>
          )}
          <View style={styles.actions}>
            <ProfileButton
              label={busy ? 'Deleting account…' : 'Delete account'}
              flavor="danger"
              disabled={busy}
              onPress={confirm}
            />
            <ProfileButton
              label="Keep my account"
              flavor="secondary"
              disabled={busy}
              onPress={close}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  sheet: {
    maxHeight: '90%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 10,
    paddingHorizontal: 24,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    backgroundColor: colors.card,
    gap: 8,
  },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#63636b',
    marginBottom: 16,
  },
  icon: {
    alignSelf: 'center',
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(239,68,68,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  glyph: { width: 30, height: 30 },
  center: { textAlign: 'center' },
  scroll: { flexGrow: 0, flexShrink: 1 },
  details: { gap: 8 },
  note: {
    padding: 12,
    gap: 8,
    marginTop: 6,
    backgroundColor: colors.elevated,
    borderRadius: radius.lg,
  },
  problem: { color: colors.danger, marginTop: 6 },
  actions: { gap: 10, marginTop: 16, marginBottom: 8 },
});
