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
  type ImageSourcePropType,
} from 'react-native';
import { colors, radius } from '../../../theme';
import { foldText } from '../../../catalog/searchText';
import { librarySongs, type LibrarySong } from '../libraryData';
import { LibraryArt, libraryType } from './LibraryParts';

type SheetProps = { inset: number; onClose: () => void };
// Resolves to false when the name could not be saved, so it can be sent again.
type OnCreate = (title: string) => Promise<boolean | void> | void;

export function NewPlaylistSheet({
  inset,
  onClose,
  onCreate,
}: SheetProps & { onCreate: OnCreate }) {
  return (
    <Sheet inset={inset} onClose={onClose}>
      <NewPlaylistForm onClose={onClose} onCreate={onCreate} />
    </Sheet>
  );
}

export function NewPlaylistForm({
  onClose,
  onCreate,
  initialTitle,
}: Omit<SheetProps, 'inset'> & {
  onCreate: OnCreate;
  initialTitle?: string;
}) {
  const [title, setTitle] = useState(initialTitle ?? '');
  const renaming = initialTitle !== undefined;
  const creating = useRef(false);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const submitted = title.trim();
  const create = async (value: string) => {
    const name = value.trim();
    if (!name || creating.current) return;
    creating.current = true;
    // The keyboard can submit before the last letters reach this state.
    setTitle(value);
    setSending(true);
    setFailed(false);
    if ((await onCreate(name)) === false) {
      creating.current = false;
      setSending(false);
      setFailed(true);
    }
  };
  return (
    <ScrollView
      style={styles.formScroll}
      bounces={false}
      keyboardShouldPersistTaps="handled"
    >
      <Text
        accessibilityRole="header"
        style={[libraryType.heading, styles.center]}
      >
        {renaming ? 'Rename playlist' : 'New playlist'}
      </Text>
      {!renaming && (
        <Text style={[libraryType.body, styles.center, styles.description]}>
          Give it a name. You can add songs right after.
        </Text>
      )}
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
      {failed && (
        <Text
          accessibilityRole="alert"
          style={[libraryType.caption, styles.error]}
        >
          Couldn’t save the playlist. Check your connection and try again.
        </Text>
      )}
      <SheetButton
        title={renaming ? 'Save name' : 'Create playlist'}
        disabled={!submitted || sending}
        onPress={() => create(title)}
      />
      <Pressable accessibilityRole="button" onPress={onClose} hitSlop={8}>
        <Text style={[libraryType.headline, styles.cancel]}>Cancel</Text>
      </Pressable>
    </ScrollView>
  );
}

export type SheetAction = {
  title: string;
  icon: ImageSourcePropType;
  onPress: () => void;
  destructive?: boolean;
};

export function OptionsSheet({
  inset,
  onClose,
  title,
  subtitle,
  artwork,
  options,
}: SheetProps & {
  title: string;
  subtitle?: string;
  artwork?: React.ReactNode;
  options: SheetAction[];
}) {
  return (
    <Sheet inset={inset} onClose={onClose}>
      <ScrollView bounces={false}>
        <View style={styles.optionHeader}>
          {artwork}
          <View style={styles.optionText}>
            <Text accessibilityRole="header" style={libraryType.headline}>
              {title}
            </Text>
            {!!subtitle && <Text style={libraryType.caption}>{subtitle}</Text>}
          </View>
        </View>
        {options.map(option => (
          <Pressable
            key={option.title}
            accessibilityRole="button"
            onPress={option.onPress}
            style={styles.option}
          >
            <Image
              source={option.icon}
              accessible={false}
              style={[styles.optionIcon, option.destructive && styles.danger]}
            />
            <Text
              style={[
                libraryType.strong,
                option.destructive && styles.dangerText,
              ]}
            >
              {option.title}
            </Text>
          </Pressable>
        ))}
        <Pressable
          accessibilityRole="button"
          onPress={onClose}
          style={styles.optionCancel}
        >
          <Text style={libraryType.strong}>Cancel</Text>
        </Pressable>
      </ScrollView>
    </Sheet>
  );
}

export function RenamePlaylistSheet({
  inset,
  onClose,
  title,
  onSave,
}: SheetProps & { title: string; onSave: OnCreate }) {
  return (
    <Sheet inset={inset} onClose={onClose}>
      <NewPlaylistForm
        initialTitle={title}
        onClose={onClose}
        onCreate={onSave}
      />
    </Sheet>
  );
}

export function DeletePlaylistSheet({
  inset,
  onClose,
  title,
  live,
  onDelete,
}: SheetProps & { title: string; live: boolean; onDelete: () => void }) {
  return (
    <Sheet inset={inset} onClose={onClose}>
      <Text
        accessibilityRole="header"
        style={[libraryType.heading, styles.center]}
      >
        Delete playlist?
      </Text>
      <Text style={[libraryType.body, styles.center, styles.description]}>
        {live
          ? `“${title}” will be deleted from your account. This can’t be undone.`
          : `“${title}” will be removed from your Library on this device.`}
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={onDelete}
        style={styles.deleteButton}
      >
        <Text style={[libraryType.strong, styles.dangerText]}>
          Delete playlist
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={onClose}
        style={styles.optionCancel}
      >
        <Text style={libraryType.strong}>Keep playlist</Text>
      </Pressable>
    </Sheet>
  );
}

// Keeps the list light; searching narrows it down.
const MAX_CHOICES = 60;

export function AddSongsSheet({
  inset,
  onClose,
  existing,
  onAdd,
  songs = librarySongs,
  searchable,
  status = 'ready',
  onRetry,
}: SheetProps & {
  existing: string[];
  onAdd: (ids: string[]) => void;
  songs?: LibrarySong[];
  searchable?: boolean;
  status?: 'loading' | 'ready' | 'error';
  onRetry?: () => void;
}) {
  const [query, setQuery] = useState('');
  const wanted = foldText(query).trim();
  const [selected, setSelected] = useState<string[]>([]);
  const choices = songs.filter(
    song =>
      !existing.includes(song.id) &&
      foldText(`${song.title} ${song.artist}`).includes(wanted),
  );
  return (
    <Sheet inset={inset} onClose={onClose}>
      <Text
        accessibilityRole="header"
        style={[libraryType.heading, styles.center]}
      >
        Add songs
      </Text>
      {searchable && (
        <View style={[styles.field, styles.searchField]}>
          <TextInput
            accessibilityLabel="Find songs"
            style={[libraryType.strong, styles.input]}
            keyboardAppearance="dark"
            value={query}
            onChangeText={setQuery}
            autoCorrect={false}
            placeholder="Find songs or artists"
            placeholderTextColor={colors.textMuted}
            selectionColor={colors.primary}
            returnKeyType="search"
          />
        </View>
      )}
      <ScrollView style={styles.selectList} keyboardShouldPersistTaps="handled">
        {choices.slice(0, MAX_CHOICES).map(song => {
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
        {status === 'loading' && (
          <Text style={libraryType.body}>Loading songs…</Text>
        )}
        {status === 'error' && (
          <Pressable accessibilityRole="button" onPress={onRetry}>
            <Text style={libraryType.body}>
              Couldn’t load songs. Tap to try again.
            </Text>
          </Pressable>
        )}
        {status === 'ready' && !choices.length && (
          <Text style={libraryType.body}>
            {wanted
              ? 'No songs match.'
              : 'All of these songs are already in this playlist.'}
          </Text>
        )}
      </ScrollView>
      <SheetButton
        // The count shows songs that a search has since hidden from the list.
        title={
          selected.length
            ? `Add ${selected.length} ${
                selected.length === 1 ? 'song' : 'songs'
              }`
            : 'Add selected songs'
        }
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
    maxHeight: '92%',
  },
  grabber: {
    width: 36,
    height: 5,
    borderRadius: 3,
    alignSelf: 'center',
    backgroundColor: '#63636b',
    marginBottom: 20,
  },
  optionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  optionText: { flex: 1, gap: 3 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    gap: 14,
  },
  optionIcon: { width: 22, height: 22, tintColor: colors.textSecondary },
  danger: { tintColor: colors.danger },
  dangerText: { color: colors.danger },
  optionCancel: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteButton: {
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: radius.pill,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
  },
  formScroll: { flexGrow: 0, flexShrink: 1 },
  center: { textAlign: 'center' },
  description: { marginTop: 6 },
  label: { marginTop: 12, marginBottom: 8 },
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
  error: { color: colors.danger, marginTop: 8 },
  searchField: { marginTop: 12 },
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
