import { useRef, useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { colors, radius } from '../../../theme';
import { ProfileButton, profileType } from './ProfileParts';

// The first of two confirmations. The second is the system alert, so a stray
// tap can't delete an account.
export function DeleteAccountSheet({
  bottom,
  premium,
  onDelete,
  onClose,
}: {
  bottom: number;
  premium: boolean;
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
            Deleting your account ends your access immediately and removes your
            playlists, favorites and listening history. If you have an active
            subscription, it is cancelled first. This can’t be undone.
          </Text>
          {premium && (
            <View style={styles.note}>
              <Image
                source={require('../assets/sparkles-note.png')}
                style={styles.noteIcon}
                accessible={false}
              />
              <Text style={[profileType.caption, styles.noteText]}>
                Premium ends right away and billing stops. Paid days left in
                this period aren’t refunded. If your subscription can’t be
                cancelled, your account won’t be deleted.
              </Text>
            </View>
          )}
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
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 12,
    gap: 10,
    marginTop: 6,
    backgroundColor: colors.elevated,
    borderRadius: radius.lg,
  },
  noteIcon: { width: 16, height: 16 },
  noteText: { flex: 1 },
  problem: { color: colors.danger, marginTop: 6 },
  actions: { gap: 10, marginTop: 16, marginBottom: 8 },
});
