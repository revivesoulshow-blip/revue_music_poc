import { useEffect, useState } from 'react';
import {
  BackHandler,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useToast } from '../../../components/Toast';
import { useLinks, type Shared } from '../../../links';
import { colors, radius } from '../../../theme';
import {
  findAlbum,
  findArtist,
  type CatalogRoute,
} from '../../catalogDetails/catalogDetails';
import { StatePanel } from '../../states/presentation/StatePanel';
import { useLibrary } from '../LibraryContext';
import {
  historyGroups,
  previewHistory,
  recentGroup,
  type LibraryPlaylist,
  type LibrarySong,
} from '../libraryData';
import { usePlaySongs } from '../usePlaySongs';
import { CatalogStatus } from '../../states/presentation/CatalogStatus';
import { CatalogueSongsSheet } from './CatalogueSongsSheet';
import {
  FavoriteCover,
  LibraryArt,
  LibraryIcon,
  LibraryRow,
  PlaylistMosaic,
  libraryType,
} from './LibraryParts';
import {
  AddSongsSheet,
  DeletePlaylistSheet,
  NewPlaylistSheet,
  OptionsSheet,
  RenamePlaylistSheet,
} from './LibrarySheets';

type Page =
  | { kind: 'root' | 'favorites' | 'history' }
  | { kind: 'playlist'; id: string };
type Props = {
  topInset: number;
  bottomInset: number;
  initialPlaylistId?: string;
  foreground: boolean;
  onBack: () => void;
  onOpen: (route: CatalogRoute) => void;
  onBrowseReleases: () => void;
};

export function LibraryScreen({
  topInset,
  bottomInset,
  initialPlaylistId,
  foreground,
  onBack,
  onOpen,
  onBrowseReleases,
}: Props) {
  const library = useLibrary();
  const { data, live, createPlaylist, addSongs, refresh } = library;
  const toast = useToast();
  const links = useLinks();
  const [page, setPage] = useState<Page>(() =>
    initialPlaylistId &&
    data.playlists.some(item => item.id === initialPlaylistId)
      ? { kind: 'playlist', id: initialPlaylistId }
      : { kind: 'root' },
  );
  const [sheet, setSheet] = useState<
    | { kind: 'new' | 'add' | 'playlist' | 'rename' | 'delete' }
    | { kind: 'song'; song: LibrarySong }
  >();
  const playlist =
    page.kind === 'playlist'
      ? data.playlists.find(item => item.id === page.id)
      : undefined;
  const root = page.kind === 'root';
  const AddSheet = live ? CatalogueSongsSheet : AddSongsSheet;

  useEffect(() => {
    if (foreground) refresh();
  }, [foreground, refresh]);

  // The open playlist can disappear, for example when it was deleted on the
  // website.
  const playlistGone = page.kind === 'playlist' && !playlist;
  useEffect(() => {
    if (playlistGone) setPage({ kind: 'root' });
  }, [playlistGone]);

  useEffect(() => {
    if (!foreground) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (page.kind === 'root') onBack();
      else setPage({ kind: 'root' });
      return true;
    });
    return () => sub.remove();
  }, [foreground, page.kind, onBack]);

  const showPlaylist = (id: string) => setPage({ kind: 'playlist', id });
  const closeSheet = () => setSheet(undefined);
  const share = (item: Shared) => {
    closeSheet();
    // Preview songs and playlists only exist in the design, not on the site.
    links.share(
      { ...item, id: live ? item.id : undefined },
      { afterSheet: true },
    );
  };

  return (
    <View style={styles.screen}>
      {page.kind === 'favorites' && (
        <Image
          source={require('../assets/favorites-glow.png')}
          style={styles.glow}
          accessible={false}
        />
      )}
      {!!playlist && (
        <Image
          source={require('../assets/playlist-glow.png')}
          style={styles.glow}
          accessible={false}
        />
      )}
      <ScrollView
        key={page.kind === 'playlist' ? page.id : page.kind}
        automaticallyAdjustContentInsets={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: topInset + (root ? 8 : 0),
            paddingBottom: bottomInset + 142,
          },
        ]}
      >
        {root && (
          <LibraryRoot
            onCreate={() => setSheet({ kind: 'new' })}
            onFavorites={() => setPage({ kind: 'favorites' })}
            onHistory={() => setPage({ kind: 'history' })}
            onPlaylist={showPlaylist}
            onOpen={onOpen}
          />
        )}
        {page.kind === 'favorites' && (
          <FavoritesPage
            onBrowseReleases={onBrowseReleases}
            onBack={() => setPage({ kind: 'root' })}
            onOpen={onOpen}
          />
        )}
        {page.kind === 'history' && (
          <HistoryPage
            onBack={() => setPage({ kind: 'root' })}
            onPlaylist={showPlaylist}
            onOpen={onOpen}
          />
        )}
        {!!playlist && (
          <PlaylistPage
            playlist={playlist}
            onBack={() => setPage({ kind: 'root' })}
            onAdd={() => setSheet({ kind: 'add' })}
            onOptions={() => setSheet({ kind: 'playlist' })}
            onSongOptions={song => setSheet({ kind: 'song', song })}
          />
        )}
      </ScrollView>
      {sheet?.kind === 'new' && (
        <NewPlaylistSheet
          inset={bottomInset}
          onClose={closeSheet}
          onCreate={async title => {
            const id = await createPlaylist(title);
            if (!id) return false;
            showPlaylist(id);
            closeSheet();
            return true;
          }}
        />
      )}
      {sheet?.kind === 'add' && playlist && (
        <AddSheet
          inset={bottomInset}
          onClose={closeSheet}
          existing={playlist.songs}
          onAdd={ids => {
            addSongs([playlist.id], ids);
            closeSheet();
          }}
        />
      )}
      {sheet?.kind === 'playlist' && playlist && (
        <OptionsSheet
          inset={bottomInset}
          onClose={closeSheet}
          title={playlist.title}
          subtitle={`${playlistKind(playlist)} · ${songCount(
            playlist.songs.length,
          )}`}
          artwork={<PlaylistMosaic playlist={playlist} size={48} />}
          options={[
            {
              title: 'Rename playlist',
              icon: require('../assets/name-icon.png'),
              onPress: () => setSheet({ kind: 'rename' }),
            },
            {
              title: 'Share',
              icon: require('../../player/assets/option-share.png'),
              onPress: () => share({ kind: 'playlist', ...playlist }),
            },
            // Only the owner can delete a playlist.
            ...(playlist.shared
              ? []
              : [
                  {
                    title: 'Delete playlist',
                    icon: require('../../profile/assets/delete.png'),
                    onPress: () => setSheet({ kind: 'delete' }),
                    destructive: true,
                  },
                ]),
          ]}
        />
      )}
      {sheet?.kind === 'rename' && playlist && (
        <RenamePlaylistSheet
          inset={bottomInset}
          title={playlist.title}
          onClose={closeSheet}
          onSave={async title => {
            closeSheet();
            if (await library.renamePlaylist(playlist.id, title.trim()))
              toast.show('Playlist renamed.');
          }}
        />
      )}
      {sheet?.kind === 'delete' && playlist && (
        <DeletePlaylistSheet
          inset={bottomInset}
          title={playlist.title}
          live={live}
          onClose={closeSheet}
          onDelete={async () => {
            closeSheet();
            setPage({ kind: 'root' });
            if (await library.deletePlaylist(playlist.id))
              toast.show('Playlist deleted.');
          }}
        />
      )}
      {sheet?.kind === 'song' && playlist && (
        <OptionsSheet
          inset={bottomInset}
          onClose={closeSheet}
          title={sheet.song.title}
          subtitle={sheet.song.artist}
          artwork={<LibraryArt artwork={sheet.song.artwork} size={48} />}
          options={[
            {
              title: data.songs.includes(sheet.song.id)
                ? 'Remove from Favorites'
                : 'Add to Favorites',
              icon: require('../../player/assets/option-heart.png'),
              onPress: () => {
                library.toggleSong(sheet.song);
                closeSheet();
              },
            },
            {
              title: 'Share',
              icon: require('../../player/assets/option-share.png'),
              onPress: () =>
                share({
                  kind: 'track',
                  id: sheet.song.id,
                  title: sheet.song.title,
                  by: sheet.song.artist,
                }),
            },
            {
              title: 'Remove from playlist',
              icon: require('../../profile/assets/delete.png'),
              onPress: async () => {
                closeSheet();
                if (await library.removeSong(playlist.id, sheet.song.id))
                  toast.show('Song removed from playlist.');
              },
              destructive: true,
            },
          ]}
        />
      )}
    </View>
  );
}

function LibraryRoot({
  onCreate,
  onFavorites,
  onHistory,
  onPlaylist,
  onOpen,
}: {
  onCreate: () => void;
  onFavorites: () => void;
  onHistory: () => void;
  onPlaylist: (id: string) => void;
  onOpen: Props['onOpen'];
}) {
  const { data, live, status, retry } = useLibrary();
  const hasHistory =
    (!live && hasPreviewHistory(data.playlists)) ||
    data.played.some(item => recentGroup(item.at));
  return (
    <View style={styles.inset}>
      <View style={styles.rootHeader}>
        <Text accessibilityRole="header" style={libraryType.title}>
          Library
        </Text>
        <LibraryIcon
          image={require('../assets/add-white.png')}
          size={22}
          label="New playlist"
          onPress={onCreate}
        />
      </View>
      {status !== 'ready' ? (
        <CatalogStatus
          load={{ status, retry }}
          missing={{ title: '', message: '' }}
        >
          {() => null}
        </CatalogStatus>
      ) : (
        <>
          <View style={styles.cards}>
            <Pressable
              accessibilityRole="button"
              onPress={onFavorites}
              style={[styles.card, styles.favoritesCard]}
            >
              <FavoriteCover />
              <View>
                <Text style={libraryType.headline}>Favorites</Text>
                <Text style={libraryType.caption}>
                  {data.songs.length
                    ? songCount(data.songs.length)
                    : 'No songs yet'}
                </Text>
              </View>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={onHistory}
              style={styles.card}
            >
              <View style={styles.historyIcon}>
                <Image
                  source={require('../assets/history.png')}
                  style={styles.icon20}
                  accessible={false}
                />
              </View>
              <View>
                <Text
                  style={libraryType.headline}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.9}
                >
                  Recently Played
                </Text>
                <Text style={libraryType.caption}>
                  {hasHistory ? 'Last 30 days' : 'Nothing yet'}
                </Text>
              </View>
            </Pressable>
          </View>
          <View style={styles.playlistHeader}>
            <Text accessibilityRole="header" style={libraryType.heading}>
              Your playlists
            </Text>
            {!!data.playlists.length && (
              <Text style={libraryType.caption}>Recent</Text>
            )}
          </View>
          {data.playlists.length ? (
            <>
              <Pressable
                accessibilityRole="button"
                onPress={onCreate}
                style={styles.newRow}
              >
                <View style={styles.createTile}>
                  <Image
                    source={require('../assets/add-amber.png')}
                    style={styles.icon22}
                    accessible={false}
                  />
                </View>
                <View>
                  <Text style={[libraryType.strong, libraryType.amber]}>
                    New playlist
                  </Text>
                  <Text style={libraryType.caption}>Start a collection</Text>
                </View>
              </Pressable>
              {data.playlists.map(playlist => (
                <LibraryRow
                  key={playlist.id}
                  height={72}
                  title={playlist.title}
                  subtitle={`Playlist · ${songCount(playlist.songs.length)}`}
                  artwork={<PlaylistMosaic playlist={playlist} size={56} />}
                  trailing={<Chevron />}
                  onPress={() => onPlaylist(playlist.id)}
                />
              ))}
            </>
          ) : (
            <StatePanel
              icon={require('../../states/assets/music.png')}
              title="No playlists yet"
              message="Make a playlist for any moment, then add songs from anywhere in the app."
              action={{
                title: 'Create playlist',
                run: onCreate,
                primary: true,
              }}
              style={styles.emptyPlaylists}
            />
          )}
          {!live && !!(data.playlists.length || data.saved.length) && (
            <>
              <Text
                accessibilityRole="header"
                style={[libraryType.heading, styles.savedHeading]}
              >
                Saved albums
              </Text>
              {data.saved
                .map(findAlbum)
                .map(
                  album =>
                    album && (
                      <LibraryRow
                        key={album.title}
                        title={album.title}
                        subtitle={`Album · ${album.subtitle}`}
                        artwork={
                          <LibraryArt artwork={album.artwork} size={48} />
                        }
                        trailing={<Chevron />}
                        onPress={() =>
                          onOpen({ kind: 'album', title: album.title })
                        }
                      />
                    ),
                )}
              {!data.saved.length && (
                <Text style={libraryType.caption}>No saved albums yet.</Text>
              )}
            </>
          )}
        </>
      )}
    </View>
  );
}

const tabs = ['Songs', 'Albums', 'Artists'] as const;
type FavoriteTab = (typeof tabs)[number];

function FavoritesPage({
  onBack,
  onOpen,
  onBrowseReleases,
}: {
  onBack: () => void;
  onOpen: Props['onOpen'];
  onBrowseReleases: () => void;
}) {
  const [tab, setTab] = useState<FavoriteTab>('Songs');
  const { data, live, findSongs, toggle, toggleSong } = useLibrary();
  const play = usePlaySongs();
  const songs = findSongs(data.songs);
  const playAll = songs.length ? () => play(songs) : undefined;
  const shuffleAll = songs.length
    ? () => play(songs, { shuffle: true })
    : undefined;
  const emptyFavorites =
    !songs.length && !data.albums.length && !data.artists.length;
  return (
    <View style={styles.inset}>
      <SubHeader
        onBack={onBack}
        trailing={
          <LibraryIcon
            image={require('../assets/shuffle-amber.png')}
            size={22}
            label="Shuffle favorite songs"
            onPress={shuffleAll}
          />
        }
      />
      <View style={styles.favoriteHero}>
        <FavoriteCover large />
        <View style={styles.favoriteTitle}>
          <Text style={[libraryType.overline, libraryType.amber]}>LIBRARY</Text>
          <Text accessibilityRole="header" style={libraryType.title}>
            Favorites
          </Text>
          <Text style={libraryType.caption}>{songCount(songs.length)}</Text>
        </View>
      </View>
      <View style={styles.favoriteActions}>
        <PlaybackButton
          label="Play"
          image={require('../assets/play.png')}
          onPress={playAll}
          primary
        />
        <PlaybackButton
          label="Shuffle"
          image={require('../assets/shuffle-white.png')}
          onPress={shuffleAll}
        />
      </View>
      {emptyFavorites ? (
        <StatePanel
          icon={require('../../states/assets/heart.png')}
          title="No favorites yet"
          message={
            live
              ? 'Tap the heart on any song to save it here.'
              : 'Tap the heart on any song to save it here on this device.'
          }
          action={{ title: 'Browse new releases', run: onBrowseReleases }}
          style={styles.emptyFavorites}
        />
      ) : (
        <>
          {/* The backend has favorites for songs only (handoff 05). */}
          <View style={styles.filters}>
            {(live ? (['Songs'] as const) : tabs).map(item => (
              <Pressable
                key={item}
                accessibilityRole="button"
                accessibilityState={{ selected: item === tab }}
                onPress={() => setTab(item)}
                style={[styles.chip, item === tab && styles.activeChip]}
              >
                <Text
                  style={[libraryType.strong, item === tab && styles.onPrimary]}
                >
                  {item}
                </Text>
              </Pressable>
            ))}
          </View>
          {tab === 'Songs' &&
            songs.map(song => (
              <LibraryRow
                key={song.id}
                title={song.title}
                subtitle={song.artist}
                artwork={<LibraryArt artwork={song.artwork} size={48} />}
                trailing={
                  <RemoveFavorite
                    label={song.title}
                    onPress={() => toggleSong(song)}
                  />
                }
                onPress={() => play(songs, { from: song })}
              />
            ))}
          {tab === 'Albums' &&
            data.albums
              .map(findAlbum)
              .map(
                album =>
                  album && (
                    <LibraryRow
                      key={album.title}
                      title={album.title}
                      subtitle={album.subtitle}
                      artwork={<LibraryArt artwork={album.artwork} size={48} />}
                      trailing={
                        <RemoveFavorite
                          label={album.title}
                          onPress={() => toggle('albums', album.title)}
                        />
                      }
                      onPress={() =>
                        onOpen({ kind: 'album', title: album.title })
                      }
                    />
                  ),
              )}
          {tab === 'Artists' &&
            data.artists
              .map(findArtist)
              .map(
                artist =>
                  artist && (
                    <LibraryRow
                      key={artist.name}
                      title={artist.name}
                      subtitle="Artist"
                      artwork={
                        <LibraryArt artwork={artist.portrait} size={48} round />
                      }
                      trailing={
                        <RemoveFavorite
                          label={artist.name}
                          onPress={() => toggle('artists', artist.name)}
                        />
                      }
                      onPress={() =>
                        onOpen({ kind: 'artist', title: artist.name })
                      }
                    />
                  ),
              )}
          {!(tab === 'Songs'
            ? songs.length
            : tab === 'Albums'
            ? data.albums.length
            : data.artists.length) && (
            <Text style={[libraryType.caption, styles.empty]}>
              No favorite {tab.toLowerCase()} yet.
            </Text>
          )}
        </>
      )}
    </View>
  );
}

function HistoryPage({
  onBack,
  onPlaylist,
  onOpen,
}: {
  onBack: () => void;
  onPlaylist: (id: string) => void;
  onOpen: Props['onOpen'];
}) {
  const { data, live, findSongs } = useLibrary();
  const toast = useToast();
  const playSongs = usePlaySongs();
  const showPreviewHistory = !live && hasPreviewHistory(data.playlists);
  const now = new Date();
  const times = new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
  return (
    <View style={styles.inset}>
      <SubHeader onBack={onBack} title="Recently Played" />
      {!showPreviewHistory &&
        !data.played.some(item => recentGroup(item.at, now)) && (
          <Text style={[libraryType.caption, styles.empty]}>
            Nothing played in the last 30 days.
          </Text>
        )}
      {historyGroups.map(group => {
        const plays = data.played.filter(
          item => recentGroup(item.at, now) === group,
        );
        const fixtures = showPreviewHistory
          ? previewHistory.filter(item => item.group === group)
          : [];
        if (!plays.length && !fixtures.length) return null;
        return (
          <View key={group} style={styles.historyGroup}>
            <Text accessibilityRole="header" style={libraryType.overline}>
              {group.toUpperCase()}
            </Text>
            {plays.map(play => {
              const [song] = findSongs([play.id]);
              return (
                song && (
                  <LibraryRow
                    key={play.id}
                    title={song.title}
                    subtitle={`Song · ${song.artist}`}
                    artwork={<LibraryArt artwork={song.artwork} size={48} />}
                    trailing={
                      <Text style={libraryType.caption}>
                        {times.format(play.at)}
                      </Text>
                    }
                    onPress={() => playSongs([song], { from: song })}
                  />
                )
              );
            })}
            {fixtures.map(item => {
              const playlist = data.playlists.find(
                entry => entry.id === item.playlist,
              );
              if (item.playlist && !playlist) return null;
              const action = item.album
                ? () => onOpen({ kind: 'album', title: item.album! })
                : item.artist
                ? () => onOpen({ kind: 'artist', title: item.artist! })
                : playlist
                ? () => onPlaylist(playlist.id)
                : () => toast.defer('Catalogue playback');
              return (
                <LibraryRow
                  key={item.title}
                  title={playlist?.title ?? item.title}
                  subtitle={
                    playlist
                      ? `Playlist · ${songCount(playlist.songs.length)}`
                      : item.subtitle
                  }
                  artwork={
                    playlist ? (
                      <PlaylistMosaic playlist={playlist} size={48} />
                    ) : (
                      <LibraryArt
                        artwork={item.artwork}
                        size={48}
                        round={!!item.artist}
                      />
                    )
                  }
                  trailing={
                    <Text style={libraryType.caption}>{item.time}</Text>
                  }
                  onPress={action}
                />
              );
            })}
          </View>
        );
      })}
    </View>
  );
}

function PlaylistPage({
  playlist,
  onBack,
  onAdd,
  onOptions,
  onSongOptions,
}: {
  playlist: LibraryPlaylist;
  onBack: () => void;
  onAdd: () => void;
  onOptions: () => void;
  onSongOptions: (song: LibrarySong) => void;
}) {
  const width = useWindowDimensions().width;
  const { findSongs, loadSongs } = useLibrary();
  const play = usePlaySongs();
  const songs = findSongs(playlist.songs);
  const [load, setLoad] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const songIds = playlist.songs;
  useEffect(() => {
    let active = true;
    setLoad('loading');
    loadSongs(songIds).then(
      () => active && setLoad('ready'),
      () => active && setLoad('error'),
    );
    return () => {
      active = false;
    };
  }, [loadSongs, songIds, attempt]);
  // Only wait for, or complain about, songs that are still missing.
  const incomplete = songs.length < songIds.length && load !== 'ready';
  return (
    <View style={styles.inset}>
      <SubHeader
        onBack={onBack}
        trailing={
          <LibraryIcon
            image={require('../../player/assets/more.png')}
            size={22}
            label="Playlist options"
            onPress={onOptions}
          />
        }
      />
      <View style={styles.playlistHero}>
        <PlaylistMosaic playlist={playlist} size={Math.min(width - 48, 200)} />
        <Text
          accessibilityRole="header"
          style={[libraryType.title, styles.center]}
        >
          {playlist.title}
        </Text>
        <Text style={libraryType.caption}>
          {playlistKind(playlist)} · {songCount(songIds.length)}
        </Text>
      </View>
      <View style={styles.playlistActions}>
        <Pressable
          accessibilityRole="button"
          onPress={onAdd}
          style={styles.addSongs}
        >
          <Image
            source={require('../assets/add-songs.png')}
            style={styles.icon18}
            accessible={false}
          />
          <Text style={libraryType.strong}>Add songs</Text>
        </Pressable>
        <View style={styles.spacer} />
        <LibraryIcon
          label="Shuffle playlist"
          image={require('../assets/playlist-shuffle.png')}
          size={24}
          onPress={
            songs.length ? () => play(songs, { shuffle: true }) : undefined
          }
          quiet
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Play playlist"
          accessibilityState={{ disabled: !songs.length }}
          disabled={!songs.length}
          onPress={() => play(songs)}
          style={styles.disc}
        >
          <Image
            source={require('../assets/playlist-play.png')}
            style={styles.icon24}
            accessible={false}
          />
        </Pressable>
      </View>
      {songs.map(song => (
        <LibraryRow
          key={song.id}
          title={song.title}
          subtitle={song.artist}
          artwork={<LibraryArt artwork={song.artwork} size={48} />}
          trailing={
            <LibraryIcon
              image={require('../../home/assets/more-row.png')}
              size={20}
              label={`Options for ${song.title}`}
              onPress={() => onSongOptions(song)}
              quiet
            />
          }
          onPress={() => play(songs, { from: song })}
        />
      ))}
      {incomplete && (
        <CatalogStatus
          load={
            load === 'error'
              ? { status: 'error', retry: () => setAttempt(n => n + 1) }
              : { status: 'loading', retry() {} }
          }
          missing={{ title: '', message: '' }}
        >
          {() => null}
        </CatalogStatus>
      )}
      {!incomplete && songs.length < songIds.length && (
        <Text style={[libraryType.caption, styles.empty]}>
          {songCount(songIds.length - songs.length)} no longer available.
        </Text>
      )}
      {!songIds.length && (
        <Text style={[libraryType.caption, styles.empty]}>
          Add songs to start your playlist.
        </Text>
      )}
    </View>
  );
}

function SubHeader({
  onBack,
  title,
  trailing,
}: {
  onBack: () => void;
  title?: string;
  trailing?: import('react').ReactNode;
}) {
  return (
    <View style={styles.subHeader}>
      <LibraryIcon
        image={require('../assets/back.png')}
        size={24}
        label="Back to Library"
        onPress={onBack}
      />
      {!!title && (
        <Text accessibilityRole="header" style={libraryType.headline}>
          {title}
        </Text>
      )}
      {trailing ?? <View style={styles.headerSpacer} />}
    </View>
  );
}

function PlaybackButton({
  label,
  image,
  primary,
  onPress,
}: {
  label: string;
  image: import('react-native').ImageSourcePropType;
  primary?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={!onPress}
      accessibilityState={{ disabled: !onPress }}
      style={[
        styles.playbackButton,
        primary && styles.activeChip,
        !onPress && styles.disabledPlayback,
      ]}
    >
      <Image source={image} style={styles.icon20} accessible={false} />
      <Text style={[libraryType.strong, primary && styles.onPrimary]}>
        {label}
      </Text>
    </Pressable>
  );
}

function RemoveFavorite({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  return (
    <LibraryIcon
      label={`Remove ${label} from Favorites`}
      size={20}
      image={require('../assets/favorite-row.png')}
      onPress={onPress}
      quiet
    />
  );
}

function Chevron() {
  return (
    <Image
      source={require('../../search/assets/recent-chevron.png')}
      style={styles.icon18}
      accessible={false}
    />
  );
}

function hasPreviewHistory(playlists: LibraryPlaylist[]) {
  return previewHistory.some(
    item =>
      item.playlist &&
      playlists.some(playlist => playlist.id === item.playlist),
  );
}

const playlistKind = (playlist: LibraryPlaylist) =>
  playlist.shared ? 'Shared playlist' : 'Your playlist';

function songCount(count: number) {
  return `${count} ${count === 1 ? 'song' : 'songs'}`;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1 },
  inset: { paddingHorizontal: 24 },
  rootHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cards: { flexDirection: 'row', gap: 12, marginTop: 20 },
  card: {
    flex: 1,
    minHeight: 148,
    padding: 16,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    backgroundColor: colors.card,
    justifyContent: 'space-between',
    gap: 10,
  },
  favoritesCard: {
    backgroundColor: 'rgba(245, 158, 11, 0.10)',
    borderColor: 'rgba(245, 158, 11, 0.30)',
  },
  historyIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.elevated,
  },
  icon18: { width: 18, height: 18 },
  icon20: { width: 20, height: 20 },
  icon22: { width: 22, height: 22 },
  icon24: { width: 24, height: 24 },
  playlistHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 28,
    marginBottom: 8,
  },
  newRow: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  createTile: {
    width: 56,
    height: 56,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#63636b',
    backgroundColor: colors.card,
    justifyContent: 'center',
    alignItems: 'center',
  },
  savedHeading: { marginTop: 26, marginBottom: 8 },
  subHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: -8,
    minHeight: 44,
  },
  headerSpacer: { width: 44 },
  glow: {
    position: 'absolute',
    width: 680,
    height: 540,
    left: '50%',
    marginLeft: -340,
    top: -240,
  },
  favoriteHero: {
    flexDirection: 'row',
    gap: 16,
    alignItems: 'center',
    marginTop: 16,
  },
  favoriteTitle: { flex: 1, gap: 4 },
  favoriteActions: { flexDirection: 'row', gap: 12, marginTop: 20 },
  disabledPlayback: { opacity: 0.4 },
  playbackButton: {
    flex: 1,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    borderRadius: radius.lg,
    backgroundColor: colors.elevated,
    gap: 8,
  },
  activeChip: { backgroundColor: colors.primary, borderColor: colors.primary },
  onPrimary: { color: colors.onPrimary },
  filters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 20,
    marginBottom: 10,
  },
  chip: {
    minHeight: 36,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: '#63636b',
    backgroundColor: colors.card,
  },
  empty: { marginTop: 14 },
  emptyPlaylists: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    borderColor: '#63636b',
    borderWidth: 1,
    borderStyle: 'dashed',
    paddingHorizontal: 20,
    paddingVertical: 28,
  },
  emptyFavorites: { marginTop: 56 },
  historyGroup: { marginTop: 14 },
  playlistHero: { alignItems: 'center', marginTop: 12, gap: 5 },
  center: { textAlign: 'center', marginTop: 12 },
  playlistActions: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 10,
    gap: 12,
  },
  addSongs: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    gap: 8,
    paddingHorizontal: 15,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: '#63636b',
  },
  spacer: { flex: 1 },
  disc: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
