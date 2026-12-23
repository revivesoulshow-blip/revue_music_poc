import { useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useLinks } from '../../../links';
import { useLibrary } from '../../library/LibraryContext';
import { LibraryArt } from '../../library/presentation/LibraryParts';
import { OptionsSheet } from '../../library/presentation/LibrarySheets';
import { useActiveTrack } from 'react-native-track-player';
import { CoverBackdrop, Shade } from '../../../components/CoverBackdrop';
import { colors, radius } from '../../../theme';
import { albumTracks, usePlayCatalogue } from '../../player/CataloguePlayback';
import { albumSummary, isActiveAlbumTrack } from '../catalogDetails';
import type {
  AlbumDetail,
  ArtistDetail,
  CatalogRoute,
  PlaylistDetail,
} from '../../../catalog/catalogTypes';
import { useCatalog, useCatalogSource } from '../../../catalog/CatalogProvider';
import { CatalogStatus } from '../../states/presentation/CatalogStatus';
import {
  DetailActions,
  DetailBar,
  DetailIcon,
  detailType,
} from './DetailControls';

import {
  CatalogTrackOptions,
  type CatalogOptionTrack,
} from './CatalogTrackOptions';
import { PlaylistContent } from './PlaylistContent';
import { PremiumBadge } from './PremiumBadge';

const notFound = {
  album: 'Album not found',
  artist: 'Artist not found',
  playlist: 'Playlist not found',
};

type Props = {
  route: CatalogRoute;
  topInset: number;
  bottomInset: number;
  premium: boolean;
  onBack: () => void;
  onOpen: (route: CatalogRoute) => void;
};

export function CatalogDetailScreen({
  route,
  topInset,
  bottomInset,
  premium,
  onBack,
  onOpen,
}: Props) {
  const links = useLinks();
  const library = useLibrary();
  const [showDetails, setShowDetails] = useState(false);
  const [trackOptions, setTrackOptions] = useState<CatalogOptionTrack>();
  // Saved albums are deferred by RSM (handoff B2): only the design preview
  // shows the Save control.
  const canSave = useCatalogSource().kind === 'preview';
  const load = useCatalog<
    AlbumDetail | ArtistDetail | PlaylistDetail | undefined
  >(`${route.kind}:${route.id ?? route.title}`, source =>
    source[route.kind](route),
  );
  const loaded = load.status === 'ready' ? load.data : undefined;
  const album =
    route.kind === 'album' ? (loaded as AlbumDetail | undefined) : undefined;
  const artist =
    route.kind === 'artist' ? (loaded as ArtistDetail | undefined) : undefined;
  const playlist =
    route.kind === 'playlist'
      ? (loaded as PlaylistDetail | undefined)
      : undefined;
  const subject = album
    ? {
        title: album.title,
        subtitle: album.subtitle,
        artwork: album.artwork,
        collection: 'albums' as const,
      }
    : artist
    ? {
        title: artist.name,
        subtitle: 'Artist',
        artwork: artist.portrait,
        collection: 'artists' as const,
      }
    : playlist
    ? { ...playlist, collection: undefined }
    : undefined;
  const collection = subject?.collection;
  const share = (afterSheet = false) => {
    if (!loaded || !subject) return;
    links.share(
      {
        kind: route.kind,
        id: loaded.id,
        title: subject.title,
        by: album?.subtitle,
        isPrivate: playlist?.isPrivate,
      },
      { afterSheet },
    );
  };
  return (
    <View style={styles.screen}>
      <ScrollView
        automaticallyAdjustContentInsets={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: bottomInset + 142 }}
      >
        {!loaded && (
          <View style={{ paddingTop: topInset + 56 }}>
            <CatalogStatus
              load={load}
              missing={{
                title: notFound[route.kind],
                message:
                  route.kind === 'playlist'
                    ? `“${route.title}” was deleted or is now private.`
                    : `“${route.title}” isn’t in the catalogue right now.`,
              }}
            >
              {() => null}
            </CatalogStatus>
          </View>
        )}
        {album && (
          <AlbumContent
            album={album}
            canSave={canSave}
            topInset={topInset}
            premium={premium}
            onOpen={onOpen}
            onShare={() => share()}
            onOptions={() => setShowDetails(true)}
            onTrackOptions={setTrackOptions}
          />
        )}
        {artist && (
          <ArtistContent
            artist={artist}
            onOpen={onOpen}
            onShare={() => share()}
            onTrackOptions={setTrackOptions}
          />
        )}
        {playlist && (
          <PlaylistContent
            playlist={playlist}
            topInset={topInset}
            premium={premium}
            onShare={() => share()}
            onOptions={() => setShowDetails(true)}
            onTrackOptions={setTrackOptions}
          />
        )}
      </ScrollView>
      <DetailBar
        top={topInset}
        kind={route.kind}
        onBack={onBack}
        onOptions={() => setShowDetails(true)}
      />
      {showDetails && subject && (
        <OptionsSheet
          inset={bottomInset}
          onClose={() => setShowDetails(false)}
          title={subject.title}
          subtitle={subject.subtitle}
          artwork={<LibraryArt artwork={subject.artwork} size={48} />}
          options={[
            // The backend has favorites for songs only (handoff 05).
            ...(library.live || !collection
              ? []
              : [
                  {
                    title: library.data[collection].includes(subject.title)
                      ? 'Remove from Favorites'
                      : 'Add to Favorites',
                    icon: require('../../player/assets/option-heart.png'),
                    onPress: () => {
                      library.toggle(collection, subject.title);
                      setShowDetails(false);
                    },
                  },
                ]),
            {
              title: 'Share',
              icon: require('../../player/assets/option-share.png'),
              onPress: () => {
                setShowDetails(false);
                share(true);
              },
            },
          ]}
        />
      )}
      {trackOptions && (
        <CatalogTrackOptions
          track={trackOptions}
          onClose={() => setTrackOptions(undefined)}
        />
      )}
    </View>
  );
}

function ArtistContent({
  artist,
  onOpen,
  onShare,
  onTrackOptions,
}: {
  artist: ArtistDetail;
  onOpen: Props['onOpen'];
  onShare: () => void;
  onTrackOptions: (track: CatalogOptionTrack) => void;
}) {
  const { data, live, toggle } = useLibrary();
  const catalogue = usePlayCatalogue();
  const [allTracks, setAllTracks] = useState(false);
  const tracks = allTracks ? artist.popular : artist.popular.slice(0, 3);
  return (
    <>
      <View style={styles.artistHero}>
        <View style={styles.artistBackground} pointerEvents="none">
          {artist.portrait ? (
            <CoverBackdrop
              artwork={artist.portrait}
              stops={[
                [0, 0.35],
                [0.45, 0.15],
                [0.8, 0.85],
                [1, 1],
              ]}
            />
          ) : (
            <>
              <Shade
                stops={[
                  [0, 0],
                  [0.38, 0.35],
                  [0.9, 1],
                ]}
              />
              <View style={styles.placeholder}>
                <Image
                  source={require('../assets/artist-placeholder.png')}
                  style={styles.placeholderIcon}
                  accessible={false}
                />
              </View>
            </>
          )}
        </View>
        <View style={styles.artistIntro}>
          <Text style={detailType.overline}>ARTIST</Text>
          <Text accessibilityRole="header" style={detailType.artistTitle}>
            {artist.name}
          </Text>
          {!!artist.genres && (
            <Text style={detailType.callout}>{artist.genres}</Text>
          )}
        </View>
      </View>
      <DetailActions
        kind="artist"
        onShare={onShare}
        favorite={data.artists.includes(artist.name)}
        onFavorite={live ? undefined : () => toggle('artists', artist.name)}
        onPlay={() => catalogue.tracks(artist.popular)}
        onShuffle={() => catalogue.tracks(artist.popular, { shuffle: true })}
      />
      {!!tracks.length && (
        <View
          style={[styles.inset, styles.artistSection, styles.popularSection]}
        >
          <View style={styles.sectionHeading}>
            <Text accessibilityRole="header" style={detailType.heading}>
              Popular
            </Text>
            {artist.popular.length > tracks.length && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="See all popular tracks"
                onPress={() => setAllTracks(true)}
                hitSlop={8}
              >
                <Text style={[detailType.callout, styles.amber]}>See all</Text>
              </Pressable>
            )}
          </View>
          {tracks.map((track, index) => (
            <View key={track.id ?? track.title} style={styles.popularTrack}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Play ${track.title}`}
                onPress={() =>
                  catalogue.tracks(artist.popular, { start: index })
                }
                style={styles.trackPlay}
              >
                <Image
                  source={track.artwork}
                  style={styles.trackArtwork}
                  accessible={false}
                />
                <View style={styles.trackText}>
                  <Text style={detailType.strong}>{track.title}</Text>
                  <Text style={detailType.caption}>{track.subtitle}</Text>
                </View>
              </Pressable>
              <DetailIcon
                name={`Options for ${track.title}`}
                image={require('../../home/assets/more-row.png')}
                size={20}
                onPress={() => onTrackOptions(track)}
              />
            </View>
          ))}
        </View>
      )}
      {!!artist.albums.length && (
        <View style={styles.artistSection}>
          <Text
            accessibilityRole="header"
            style={[detailType.heading, styles.inset]}
          >
            Discography
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.discography}
          >
            {artist.albums.map(album => (
              <Pressable
                key={album.id ?? album.title}
                accessibilityRole="link"
                accessibilityLabel={`Open album ${album.title}`}
                onPress={() =>
                  onOpen({ kind: 'album', title: album.title, id: album.id })
                }
                style={styles.discographyCard}
              >
                <View style={styles.discographyArt}>
                  <Image
                    source={album.artwork}
                    style={styles.albumTileImage}
                    accessible={false}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Play ${album.title}`}
                    onPress={event => {
                      event.stopPropagation();
                      catalogue.album(album);
                    }}
                    style={styles.tilePlay}
                  >
                    <Image
                      source={require('../../home/assets/play.png')}
                      style={styles.tilePlayIcon}
                      accessible={false}
                    />
                  </Pressable>
                </View>
                <Text style={detailType.strong} numberOfLines={1}>
                  {album.title}
                </Text>
                <Text style={detailType.caption}>
                  {album.tracks
                    ? `Album · ${album.tracks.length} songs`
                    : 'Album'}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}
      {!!artist.about && (
        <View style={[styles.inset, styles.artistSection]}>
          <Text accessibilityRole="header" style={detailType.heading}>
            About
          </Text>
          <Text style={[detailType.body, styles.muted]}>{artist.about}</Text>
        </View>
      )}
    </>
  );
}

function AlbumContent({
  album,
  canSave,
  topInset,
  premium,
  onOpen,
  onShare,
  onOptions,
  onTrackOptions,
}: {
  album: AlbumDetail;
  canSave: boolean;
  topInset: number;
  premium: boolean;
  onOpen: Props['onOpen'];
  onShare: () => void;
  onOptions: () => void;
  onTrackOptions: (track: CatalogOptionTrack) => void;
}) {
  const { data, live, toggle } = useLibrary();
  const current = useActiveTrack();
  const catalogue = usePlayCatalogue();
  const playable = albumTracks(album);
  const width = useWindowDimensions().width;
  const artSize = Math.max(0, Math.min(232, width - 48));
  return (
    <>
      <View pointerEvents="none" style={styles.albumBackground}>
        <Image
          source={album.artwork}
          style={styles.albumTileImage}
          blurRadius={35}
          accessible={false}
        />
        <View
          style={[
            StyleSheet.absoluteFill,
            album.lightCover ? styles.deepTint : styles.softTint,
          ]}
        />
        <Shade
          stops={[
            [0, album.lightCover ? 0.4 : 0.1],
            [0.6, 0.55],
            [1, 1],
          ]}
        />
      </View>
      <View style={[styles.albumIntro, { paddingTop: topInset + 50 }]}>
        <Image
          source={album.artwork}
          style={[styles.albumCover, { width: artSize, height: artSize }]}
          accessible={false}
        />
        <Text
          accessibilityRole="header"
          style={[detailType.albumTitle, styles.albumTitle]}
        >
          {album.title}
        </Text>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`Open artist ${album.subtitle}`}
          hitSlop={8}
          onPress={() =>
            onOpen({
              kind: 'artist',
              title: album.subtitle,
              id: album.artistId,
            })
          }
          style={styles.artistLink}
        >
          {album.artistAvatar && (
            <Image
              source={album.artistAvatar}
              style={styles.artistAvatar}
              accessible={false}
            />
          )}
          <Text style={[detailType.strong, styles.amber]}>
            {album.subtitle}
          </Text>
        </Pressable>
        <Text style={detailType.caption}>{albumSummary(album)}</Text>
      </View>
      <DetailActions
        kind="album"
        onShare={onShare}
        onOptions={onOptions}
        favorite={data.albums.includes(album.title)}
        onFavorite={live ? undefined : () => toggle('albums', album.title)}
        saved={data.saved.includes(album.title)}
        onPlay={() => catalogue.tracks(playable)}
        onShuffle={() => catalogue.tracks(playable, { shuffle: true })}
        onSave={canSave ? () => toggle('saved', album.title) : undefined}
      />
      <View style={[styles.inset, styles.albumTrackList]}>
        {album.tracks?.length ? (
          album.tracks.map((track, index) => {
            const isActive = isActiveAlbumTrack(current, album, track.title);
            const locked = track.premium && !premium;
            return (
              <View
                key={track.id ?? `${index}/${track.title}`}
                style={styles.albumTrack}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Play ${track.title}`}
                  onPress={() => catalogue.tracks(playable, { start: index })}
                  style={styles.trackPlay}
                >
                  <View style={styles.trackNumber}>
                    {isActive ? (
                      <View
                        accessible
                        accessibilityLabel="Now playing"
                        style={styles.levels}
                      >
                        {[8, 14, 6].map(height => (
                          <View
                            key={height}
                            style={[styles.level, { height }]}
                          />
                        ))}
                      </View>
                    ) : (
                      <Text style={detailType.callout}>{index + 1}</Text>
                    )}
                  </View>
                  <View style={styles.trackText}>
                    <Text
                      style={[
                        detailType.strong,
                        locked && styles.muted,
                        isActive && styles.amber,
                      ]}
                    >
                      {track.title}
                    </Text>
                    <Text style={detailType.caption}>{track.duration}</Text>
                  </View>
                  {locked && <PremiumBadge />}
                </Pressable>
                <DetailIcon
                  name={`Options for ${track.title}`}
                  image={require('../assets/track-more.png')}
                  size={20}
                  onPress={() =>
                    onTrackOptions({
                      id: track.id,
                      title: track.title,
                      subtitle: album.subtitle,
                      artwork: album.artwork,
                    })
                  }
                />
              </View>
            );
          })
        ) : (
          <Text style={detailType.callout}>Track list unavailable.</Text>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  inset: { paddingHorizontal: 24 },
  artistHero: {
    minHeight: 406,
    justifyContent: 'flex-end',
    paddingHorizontal: 24,
    paddingBottom: 42,
  },
  artistBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 420,
    backgroundColor: '#29292e',
  },
  artistIntro: { gap: 4 },
  placeholder: {
    position: 'absolute',
    top: 120,
    left: '50%',
    marginLeft: -56,
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: '#39393f',
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderIcon: { width: 56, height: 56 },
  artistSection: { gap: 10, marginTop: 32 },
  popularSection: { marginTop: 48, gap: 0 },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  trackPlay: {
    flex: 1,
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  popularTrack: {
    minHeight: 64,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  trackArtwork: { width: 48, height: 48, borderRadius: radius.md },
  trackText: { flex: 1, gap: 2 },
  discography: { paddingHorizontal: 24, gap: 14 },
  discographyCard: { width: 160, gap: 3 },
  discographyArt: {
    width: 160,
    height: 160,
    overflow: 'hidden',
    borderRadius: radius.lg,
    marginBottom: 5,
  },
  albumTileImage: { width: '100%', height: '100%' },
  tilePlay: {
    position: 'absolute',
    width: 40,
    height: 40,
    right: 10,
    bottom: 10,
    borderRadius: radius.pill,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.primary,
  },
  tilePlayIcon: { width: 20, height: 20 },
  muted: { color: colors.textMuted },
  amber: { color: colors.primary },
  albumIntro: {
    paddingHorizontal: 24,
    alignItems: 'center',
    marginBottom: 18,
    gap: 4,
  },
  albumBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 524,
    overflow: 'hidden',
  },
  softTint: { backgroundColor: 'rgba(0, 0, 0, 0.30)' },
  deepTint: { backgroundColor: 'rgba(0, 0, 0, 0.58)' },
  albumCover: {
    borderRadius: radius.xl,
    backgroundColor: colors.card,
    marginBottom: 16,
  },
  albumTitle: { textAlign: 'center' },
  artistLink: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  artistAvatar: { width: 22, height: 22, borderRadius: 11 },
  albumTrackList: { marginTop: 10 },
  albumTrack: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  trackNumber: {
    width: 28,
    justifyContent: 'center',
    alignItems: 'flex-start',
    paddingLeft: 6,
  },
  levels: { flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  level: { width: 3, borderRadius: 1.5, backgroundColor: colors.primary },
});
