import { useRef, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { colors, radius } from '../../../theme';
import { librarySongs } from '../libraryData';
import { LibraryArt, libraryType } from './LibraryParts';

type SheetProps = { inset: number; onClose: () => void };

export function NewPlaylistSheet({
  inset,
  onClose,
  onCreate,
}: SheetProps & { onCreate: (title: string) => void }) {
  return (
    <Sheet inset={inset} onClose={onClose}>
      <NewPlaylistForm onClose={onClose} onCreate={onCreate} />
    </Sheet>
  );
}

export function NewPlaylistForm({
  onClose,
  onCreate,
}: Omit<SheetProps, 'inset'> & { onCreate: (title: string) => void }) {
  const [title, setTitle] = useState('');
  const creating = useRef(false);
  const submitted = title.trim();
  const create = (value: string) => {
    const name = value.trim();
    if (!name || creating.current) return;
    creating.current = true;
    onCreate(name);
  };
  return (
    <>
      <Text
        accessibilityRole="header"
        style={[libraryType.heading, styles.center]}
      >
        New playlist
      </Text>
      <Text style={[libraryType.body, styles.center, styles.description]}>
        Give it a name. You can add songs right after.
      </Text>
      <Text style={[libraryType.caption, styles.label]}>Playlist name</Text>
      <View style={styles.field}>
        <Image
          source={require('../assets/name-icon.png')}
          style={styles.fieldIcon}
          accessible={false}
        />
        <TextInput
          accessibilityLabel="Playlist name"
          style={[libraryType.strong, styles.input]}
          keyboardAppearance="dark"
          value={title}
          onChangeText={setTitle}
          maxLength={80}
          placeholder="Playlist name"
          placeholderTextColor={colors.textMuted}
          selectionColor={colors.primary}
          returnKeyType="done"
          onSubmitEditing={event => create(event.nativeEvent.text)}
        />
      </View>
      <SheetButton
        title="Create playlist"
        disabled={!submitted}
        onPress={() => create(title)}
      />
      <Pressable accessibilityRole="button" onPress={onClose} hitSlop={8}>
        <Text style={[libraryType.headline, styles.cancel]}>Cancel</Text>
      </Pressable>
    </>
  );
}

export function AddSongsSheet({
  inset,
  onClose,
  existing,
  onAdd,
}: SheetProps & { existing: string[]; onAdd: (ids: string[]) => void }) {
  const [selected, setSelected] = useState<string[]>([]);
  const choices = librarySongs.filter(song => !existing.includes(song.id));
  return (
    <Sheet inset={inset} onClose={onClose}>
      <Text
        accessibilityRole="header"
        style={[libraryType.heading, styles.center]}
      >
        Add songs
      </Text>
      <ScrollView style={styles.selectList} keyboardShouldPersistTaps="handled">
        {choices.map(song => {
          const checked = selected.includes(song.id);
          return (
            <Pressable
              key={song.id}
              accessibilityRole="checkbox"
              accessibilityState={{ checked }}
              onPress={() =>
                setSelected(previous =>
                  checked
                    ? previous.filter(id => id !== song.id)
                    : [...previous, song.id],
                )
              }
              style={styles.choice}
            >
              <LibraryArt artwork={song.artwork} size={44} />
              <View style={styles.choiceLabel}>
                <Text style={libraryType.strong}>{song.title}</Text>
                <Text style={libraryType.caption}>{song.artist}</Text>
              </View>
              <Text style={[libraryType.headline, libraryType.amber]}>
                {checked ? '✓' : '+'}
              </Text>
            </Pressable>
          );
        })}
        {!choices.length && (
          <Text style={libraryType.body}>
            All preview songs are already in this playlist.
          </Text>
        )}
      </ScrollView>
      <SheetButton
        title="Add selected songs"
        onPress={() => onAdd(selected)}
        disabled={selected.length === 0}
      />
      <Pressable accessibilityRole="button" onPress={onClose} hitSlop={8}>
        <Text style={[libraryType.headline, styles.cancel]}>Cancel</Text>
      </Pressable>
    </Sheet>
  );
}

function Sheet({
  inset,
  onClose,
  children,
}: SheetProps & { children: import('react').ReactNode }) {
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close sheet"
        />
        <View
          accessibilityViewIsModal
          style={[styles.sheet, { paddingBottom: inset + 6 }]}
        >
          <View style={styles.grabber} />
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function SheetButton({
  title,
  onPress,
  disabled,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      onPress={onPress}
      disabled={disabled}
      style={[styles.button, disabled && styles.buttonDisabled]}
    >
      <Text style={[libraryType.strong, styles.buttonLabel]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.59)',
  },
  sheet: {
    backgroundColor: colors.card,
    borderColor: colors.cardBorder,
    borderWidth: 1,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 10,
  },
  grabber: {
    width: 36,
    height: 5,
    borderRadius: 3,
    alignSelf: 'center',
    backgroundColor: '#63636b',
    marginBottom: 20,
  },
  center: { textAlign: 'center' },
  description: { marginTop: 6 },
  label: { marginTop: 24, marginBottom: 8 },
  field: {
    minHeight: 52,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.primary,
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
  },
  fieldIcon: { width: 20, height: 20 },
  input: {
    flex: 1,
    minHeight: 48,
    paddingVertical: 6,
    paddingHorizontal: 0,
    fontFamily: 'Inter-Regular',
  },
  button: {
    minHeight: 52,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 24,
  },
  buttonDisabled: { opacity: 0.55 },
  buttonLabel: { color: colors.onPrimary },
  cancel: { textAlign: 'center', color: colors.textMuted, paddingVertical: 11 },
  selectList: { maxHeight: 350, marginTop: 12 },
  choice: {
    flexDirection: 'row',
    minHeight: 60,
    alignItems: 'center',
    gap: 12,
  },
  choiceLabel: { flex: 1 },
});
