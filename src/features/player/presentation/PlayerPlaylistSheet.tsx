import { useState } from 'react';
import {
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { colors, radius } from '../../../theme';
import { useLocalLibrary } from '../../library/LocalLibrary';
import type { LibraryPlaylist, LibrarySong } from '../../library/libraryData';
import {
  libraryType,
  PlaylistMosaic,
} from '../../library/presentation/LibraryParts';
import { NewPlaylistForm } from '../../library/presentation/LibrarySheets';

type Props = {
  song: LibrarySong;
  bottomInset: number;
  creating: boolean;
  onStartCreating: () => void;
  onCancel: () => void;
  onFinish: (playlists: LibraryPlaylist[]) => void;
};

export function PlayerPlaylistSheet({
  song,
  bottomInset,
  creating,
  onStartCreating,
  onCancel,
  onFinish,
}: Props) {
  const { data, ready, createPlaylist, addSongsToPlaylists } =
    useLocalLibrary();
  const [selected, setSelected] = useState<string[]>([]);

  function finish() {
    const destinations = data.playlists.filter(
      playlist =>
        selected.includes(playlist.id) && !playlist.songs.includes(song.id),
    );
    if (destinations.length) {
      addSongsToPlaylists(
        destinations.map(playlist => playlist.id),
        [song.id],
      );
    }
    onFinish(destinations);
  }

  return (
    <KeyboardAvoidingView
      style={styles.overlay}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Pressable
        style={StyleSheet.absoluteFill}
        accessibilityRole="button"
        accessibilityLabel={
          creating ? 'Cancel new playlist' : 'Close Add to playlist'
        }
        onPress={onCancel}
      />
      <View
        accessibilityViewIsModal
        style={[
          styles.sheet,
          {
            paddingBottom: creating
              ? bottomInset + 6
              : Math.max(bottomInset, 16) + 2,
          },
        ]}
      >
        <View style={styles.handle} />
        {creating ? (
          <ScrollView bounces={false} keyboardShouldPersistTaps="handled">
            <NewPlaylistForm
              onClose={onCancel}
              onCreate={title => {
                const id = createPlaylist(title);
                setSelected(previous => [...previous, id]);
                Keyboard.dismiss();
                onCancel();
              }}
            />
          </ScrollView>
        ) : (
          <>
            <View style={styles.heading}>
              <Text
                accessibilityRole="header"
                style={[libraryType.heading, styles.flex]}
              >
                Add to playlist
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: !ready }}
                disabled={!ready}
                onPress={finish}
                hitSlop={8}
              >
                <Text style={[libraryType.strong, libraryType.amber]}>
                  Done
                </Text>
              </Pressable>
            </View>
            <Text
              numberOfLines={2}
              style={[libraryType.caption, styles.subtitle]}
            >
              {song.title} · {song.artist}
            </Text>
            {ready ? (
              <ScrollView bounces={false} keyboardShouldPersistTaps="handled">
                <Pressable
                  accessibilityRole="button"
                  onPress={onStartCreating}
                  style={styles.row}
                >
                  <View style={styles.newTile}>
                    <Image
                      source={require('../assets/playlist-plus.png')}
                      style={styles.plus}
                      accessible={false}
                    />
                  </View>
                  <Text style={[libraryType.strong, libraryType.amber]}>
                    New playlist
                  </Text>
                </Pressable>
                {data.playlists.map(playlist => {
                  const added = playlist.songs.includes(song.id);
                  const checked = added || selected.includes(playlist.id);
                  const count = playlist.songs.length;
                  return (
                    <Pressable
                      key={playlist.id}
                      accessibilityRole="checkbox"
                      accessibilityLabel={playlist.title}
                      accessibilityHint={
                        added ? 'Already contains this track' : undefined
                      }
                      accessibilityState={{ checked, disabled: added }}
                      disabled={added}
                      onPress={() =>
                        setSelected(previous =>
                          previous.includes(playlist.id)
                            ? previous.filter(id => id !== playlist.id)
                            : [...previous, playlist.id],
                        )
                      }
                      style={styles.row}
                    >
                      <PlaylistMosaic playlist={playlist} size={52} />
                      <View style={styles.rowText}>
                        <Text numberOfLines={1} style={libraryType.strong}>
                          {playlist.title}
                        </Text>
                        <Text style={libraryType.caption}>
                          {count} {count === 1 ? 'song' : 'songs'}
                          {added ? ' · Added' : ''}
                        </Text>
                      </View>
                      <View style={styles.checkArea}>
                        {checked ? (
                          <PlaylistCheck />
                        ) : (
                          <View style={styles.unchecked} />
                        )}
                      </View>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : (
              <Text
                accessibilityLiveRegion="polite"
                style={libraryType.caption}
              >
                Loading playlists…
              </Text>
            )}
          </>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

export function PlaylistAddedNotice({
  playlists,
  onView,
}: {
  playlists: LibraryPlaylist[];
  onView: () => void;
}) {
  const text =
    playlists.length === 1
      ? `Added to ${playlists[0].title}`
      : `Added to ${playlists.length} playlists`;

  return (
    <View accessibilityLiveRegion="polite" style={styles.notice}>
      <PlaylistCheck />
      <Text
        accessibilityRole="alert"
        numberOfLines={2}
        style={[libraryType.strong, styles.flex]}
      >
        {text}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          playlists.length === 1 ? `View ${playlists[0].title}` : 'View Library'
        }
        onPress={onView}
        hitSlop={8}
      >
        <Text style={[libraryType.strong, libraryType.amber]}>View</Text>
      </Pressable>
    </View>
  );
}

function PlaylistCheck() {
  return (
    <View style={styles.checked}>
      <Image
        source={require('../assets/playlist-check.png')}
        style={styles.check}
        accessible={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.58)',
  },
  sheet: {
    maxHeight: '88%',
    backgroundColor: colors.card,
    borderColor: colors.cardBorder,
    borderWidth: 1,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 10,
  },
  handle: {
    width: 36,
    height: 5,
    borderRadius: 3,
    alignSelf: 'center',
    backgroundColor: '#63636b',
    marginBottom: 14,
  },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  subtitle: { marginTop: 4, marginBottom: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    gap: 14,
  },
  rowText: { flex: 1, gap: 2 },
  newTile: {
    width: 52,
    height: 52,
    borderRadius: radius.sm,
    backgroundColor: colors.elevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plus: { width: 22, height: 22 },
  checkArea: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checked: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  check: { width: 16, height: 16 },
  unchecked: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: '#63636b',
  },
  notice: {
    marginHorizontal: 16,
    marginBottom: 6,
    minHeight: 52,
    borderRadius: radius.xl,
    backgroundColor: colors.elevated,
    paddingVertical: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
});
