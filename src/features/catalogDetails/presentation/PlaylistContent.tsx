import { useState } from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useActiveTrack } from 'react-native-track-player';
import type { PlaylistDetail } from '../../../catalog/catalogTypes';
import { Shade } from '../../../components/CoverBackdrop';
import { colors, radius } from '../../../theme';
import { usePlayCatalogue } from '../../player/CataloguePlayback';
import type { CatalogOptionTrack } from './CatalogTrackOptions';
import { DetailActions, DetailIcon, detailType } from './DetailControls';
import { PremiumBadge } from './PremiumBadge';

// Playlists can hold hundreds of songs; the rest are shown on request.
const FIRST_SONGS = 50;

const songCount = (count: number) =>
  `${count} ${count === 1 ? 'song' : 'songs'}`;

// Someone's public playlist, to play but not to edit. The member's own
// playlists are edited in the Library.
export function PlaylistContent({
  playlist,
  topInset,
  premium,
  onShare,
  onOptions,
  onTrackOptions,
}: {
  playlist: PlaylistDetail;
  topInset: number;
  premium: boolean;
  onShare: () => void;
  onOptions: () => void;
  onTrackOptions: (track: CatalogOptionTrack) => void;
}) {
  const current = useActiveTrack();
  const catalogue = usePlayCatalogue();
  const width = useWindowDimensions().width;
  const [showAll, setShowAll] = useState(false);
  const { tracks, missing } = playlist;
  const songs = tracks ?? [];
  const visible = showAll ? songs : songs.slice(0, FIRST_SONGS);
  const artSize = Math.max(0, Math.min(232, width - 48));
  return (
    <>
      <View pointerEvents="none" style={styles.background}>
        <Image
          source={playlist.artwork}
          style={styles.fill}
          blurRadius={35}
          accessible={false}
        />
        <View style={[StyleSheet.absoluteFill, styles.tint]} />
        <Shade
          stops={[
            [0, 0.1],
            [0.6, 0.55],
            [1, 1],
          ]}
        />
      </View>
      <View style={[styles.intro, { paddingTop: topInset + 50 }]}>
        <Image
          source={playlist.artwork}
          style={[styles.cover, { width: artSize, height: artSize }]}
          accessible={false}
        />
        <Text
          accessibilityRole="header"
          style={[detailType.albumTitle, styles.center]}
        >
          {playlist.title}
        </Text>
        {!!playlist.description && (
          <Text style={[detailType.callout, styles.center]}>
            {playlist.description}
          </Text>
        )}
        <Text style={detailType.caption}>
          {tracks ? `Playlist · ${songCount(songs.length)}` : playlist.subtitle}
        </Text>
      </View>
      <DetailActions
        kind="playlist"
        onShare={onShare}
        onOptions={onOptions}
        onPlay={() => catalogue.tracks(songs)}
        onShuffle={() => catalogue.tracks(songs, { shuffle: true })}
      />
      <View style={styles.list}>
        {visible.map((track, index) => {
          const isActive = !!track.id && current?.catalogueId === track.id;
          const locked = track.premium && !premium;
          return (
            <View key={`${index}/${track.id}`} style={styles.track}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Play ${track.title} by ${track.subtitle}`}
                accessibilityState={{ selected: isActive }}
                onPress={() => catalogue.tracks(songs, { start: index })}
                style={styles.trackPlay}
              >
                <Image
                  source={track.artwork}
                  style={styles.trackArtwork}
                  accessible={false}
                />
                <View style={styles.trackText}>
                  <Text
                    numberOfLines={1}
                    style={[
                      detailType.strong,
                      locked && styles.muted,
                      isActive && styles.amber,
                    ]}
                  >
                    {track.title}
                  </Text>
                  <Text numberOfLines={1} style={detailType.caption}>
                    {track.subtitle}
                  </Text>
                </View>
                {locked && <PremiumBadge />}
              </Pressable>
              <DetailIcon
                name={`Options for ${track.title}`}
                image={require('../assets/track-more.png')}
                size={20}
                onPress={() => onTrackOptions(track)}
              />
            </View>
          );
        })}
        {songs.length > visible.length && (
          <Pressable
            accessibilityRole="button"
            onPress={() => setShowAll(true)}
            style={styles.showAll}
          >
            <Text style={[detailType.callout, styles.amber]}>
              Show all {songCount(songs.length)}
            </Text>
          </Pressable>
        )}
        {!songs.length && !missing && (
          <Text style={detailType.callout}>
            {tracks
              ? 'This playlist has no songs yet.'
              : 'Track list unavailable.'}
          </Text>
        )}
        {!!missing && (
          <Text style={[detailType.caption, styles.missing]}>
            {songCount(missing)} no longer available.
          </Text>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  background: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 524,
    overflow: 'hidden',
  },
  fill: { width: '100%', height: '100%' },
  tint: { backgroundColor: 'rgba(0, 0, 0, 0.30)' },
  intro: {
    paddingHorizontal: 24,
    alignItems: 'center',
    marginBottom: 18,
    gap: 4,
  },
  cover: {
    borderRadius: radius.xl,
    backgroundColor: colors.card,
    marginBottom: 16,
  },
  center: { textAlign: 'center' },
  list: { paddingHorizontal: 24, marginTop: 10 },
  track: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  trackPlay: {
    flex: 1,
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  trackArtwork: { width: 48, height: 48, borderRadius: radius.md },
  trackText: { flex: 1, gap: 2 },
  muted: { color: colors.textMuted },
  amber: { color: colors.primary },
  showAll: { minHeight: 48, justifyContent: 'center', alignItems: 'center' },
  missing: { marginTop: 12 },
});
