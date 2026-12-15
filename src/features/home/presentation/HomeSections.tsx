import { useState, type ReactNode } from 'react';
import { CatalogTrackOptions } from '../../catalogDetails/presentation/CatalogTrackOptions';
import { useToast } from '../../../components/Toast';
import { usePlayCatalogue } from '../../player/CataloguePlayback';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CoverBackdrop } from '../../../components/CoverBackdrop';
import { colors, radius } from '../../../theme';
import type {
  Cover,
  GenreTile,
  TrackCover,
} from '../../../catalog/catalogTypes';
import { type } from './homeStyles';

export function FeaturedRelease({
  release: featuredRelease,
  onOpen,
  dimmed,
}: {
  release: Cover;
  onOpen: () => void;
  dimmed?: boolean;
}) {
  const catalogue = usePlayCatalogue();
  return (
    <View style={[styles.hero, dimmed && styles.dimmed]}>
      <CoverBackdrop
        artwork={featuredRelease.artwork}
        stops={[
          [0, 0],
          [0.45, 0.15],
          [1, 0.92],
        ]}
      />
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`Open album ${featuredRelease.title}`}
        onPress={onOpen}
        style={styles.heroContent}
      >
        <View style={styles.newBadge}>
          <Text style={[type.overline, styles.newLabel]}>NEW</Text>
        </View>
        <Text style={[type.overline, styles.releaseLabel]}>
          NEW RELEASE · ALBUM
        </Text>
        <Text numberOfLines={2} style={type.title}>
          {featuredRelease.title}
        </Text>
        <Text numberOfLines={1} style={type.callout}>
          {featuredRelease.subtitle}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Play ${featuredRelease.title}`}
        onPress={() => catalogue.album(featuredRelease)}
        style={[styles.disc, styles.heroDisc]}
      >
        <Image
          source={require('../assets/play-hero.png')}
          style={styles.icon20}
          accessible={false}
        />
      </Pressable>
    </View>
  );
}

function Section({
  title,
  children,
  onSeeAll,
}: {
  title: string;
  children: ReactNode;
  onSeeAll?: () => void;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeading}>
        <Text
          accessibilityRole="header"
          style={[type.section, styles.sectionTitle]}
        >
          {title}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`See all ${title.toLowerCase()}`}
          accessibilityState={{ disabled: !onSeeAll }}
          disabled={!onSeeAll}
          onPress={onSeeAll}
          hitSlop={8}
          style={styles.seeAll}
        >
          <Text style={[type.callout, styles.seeAllLabel]}>See all</Text>
          <Image
            source={require('../assets/chevron-section.png')}
            style={styles.chevron}
            accessible={false}
          />
        </Pressable>
      </View>
      {children}
    </View>
  );
}

export function CoverCarousel({
  title,
  items,
  playlist,
  onOpen,
  onSeeAll,
  dimmed,
}: {
  title: string;
  items: Cover[];
  playlist?: boolean;
  onOpen?: (item: Cover) => void;
  onSeeAll?: () => void;
  dimmed?: boolean;
}) {
  const toast = useToast();
  const catalogue = usePlayCatalogue();
  const featured = () => toast.defer('Featured playlists');
  return (
    <Section
      title={title}
      onSeeAll={onSeeAll ?? (playlist ? featured : undefined)}
    >
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={dimmed && styles.dimmed}
        contentContainerStyle={styles.carousel}
      >
        {items.map(item => (
          <Pressable
            key={item.id ?? item.title}
            style={styles.album}
            accessibilityRole="link"
            accessibilityLabel={`Open ${playlist ? 'playlist' : 'album'} ${
              item.title
            }`}
            onPress={onOpen ? () => onOpen(item) : featured}
          >
            <View style={styles.cover}>
              <Image
                source={item.artwork}
                style={styles.backdrop}
                accessible={false}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Play ${item.title}`}
                onPress={event => {
                  event.stopPropagation();
                  if (playlist) catalogue.playlist(item);
                  else catalogue.album(item);
                }}
                style={[styles.disc, styles.coverDisc]}
              >
                <Image
                  source={
                    playlist
                      ? require('../assets/play-small.png')
                      : require('../assets/play.png')
                  }
                  style={playlist ? styles.icon18 : styles.icon20}
                  accessible={false}
                />
              </Pressable>
            </View>
            <View style={styles.metadata}>
              <Text numberOfLines={1} style={type.strong}>
                {item.title}
              </Text>
              <Text numberOfLines={1} style={type.caption}>
                {item.subtitle}
              </Text>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </Section>
  );
}

export function GenreGrid({
  genres,
  onSeeAll,
  onOpen,
}: {
  genres: GenreTile[];
  onSeeAll: () => void;
  onOpen: (genre: GenreTile) => void;
}) {
  return (
    <Section title="Browse by Genre" onSeeAll={onSeeAll}>
      <View style={styles.genreGrid}>
        {genres.map(genre => (
          <Pressable
            key={genre.id ?? genre.title}
            accessibilityRole="link"
            onPress={() => onOpen(genre)}
            style={styles.genreTile}
          >
            <CoverBackdrop
              artwork={genre.artwork}
              stops={[
                [0, 0.1],
                [1, 0.8],
              ]}
            />
            <Text style={type.strong}>{genre.title}</Text>
          </Pressable>
        ))}
      </View>
    </Section>
  );
}

export function PopularTracks({
  tracks: popularTracks,
  premium,
  onSeeAll,
}: {
  tracks: TrackCover[];
  premium: boolean;
  onSeeAll: () => void;
}) {
  const catalogue = usePlayCatalogue();
  const [options, setOptions] = useState<Cover>();
  return (
    <Section title="Popular Tracks" onSeeAll={onSeeAll}>
      <View style={styles.trackList}>
        {popularTracks.map((track, index) => (
          <View key={track.id ?? track.title} style={styles.track}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Play ${track.title} by ${track.subtitle}`}
              onPress={() => catalogue.tracks(popularTracks, { start: index })}
              style={styles.trackPlay}
            >
              <Image
                source={track.artwork}
                style={styles.trackArt}
                accessible={false}
              />
              <View style={styles.trackText}>
                <Text numberOfLines={1} style={type.strong}>
                  {track.title}
                </Text>
                <Text numberOfLines={1} style={type.caption}>
                  {track.subtitle}
                </Text>
              </View>
              {track.premium && !premium && (
                <View style={styles.premiumBadge}>
                  <Image
                    source={require('../assets/lock.png')}
                    style={styles.lock}
                    accessible={false}
                  />
                  <Text style={type.overline}>PREMIUM</Text>
                </View>
              )}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`More options for ${track.title}`}
              onPress={() => setOptions(track)}
              style={styles.more}
            >
              <Image
                source={require('../assets/more-row.png')}
                style={styles.icon20}
                accessible={false}
              />
            </Pressable>
          </View>
        ))}
      </View>
      {options && (
        <CatalogTrackOptions
          track={options}
          onClose={() => setOptions(undefined)}
        />
      )}
    </Section>
  );
}

const styles = StyleSheet.create({
  dimmed: { opacity: 0.45 },
  hero: {
    marginHorizontal: 24,
    minHeight: 236,
    justifyContent: 'flex-end',
    gap: 6,
    padding: 20,
    paddingRight: 88,
    borderRadius: radius.xl,
    overflow: 'hidden',
  },
  backdrop: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  heroContent: { gap: 6, alignSelf: 'stretch' },
  newBadge: {
    alignSelf: 'flex-start',
    borderRadius: radius.sm,
    backgroundColor: colors.primary,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  newLabel: { color: colors.onPrimary },
  releaseLabel: { marginTop: 4 },
  disc: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    position: 'absolute',
  },
  heroDisc: { width: 52, height: 52, right: 20, bottom: 20 },
  coverDisc: { width: 40, height: 40, right: 10, bottom: 10 },
  icon20: { width: 20, height: 20 },
  icon18: { width: 18.182, height: 18.182 },
  section: { marginTop: 32, gap: 14 },
  sectionHeading: {
    marginHorizontal: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  sectionTitle: { flex: 1 },
  seeAll: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  seeAllLabel: { color: colors.primaryLight },
  chevron: { width: 16, height: 16 },
  carousel: { gap: 14, paddingHorizontal: 24 },
  album: { width: 160, gap: 10 },
  cover: {
    width: 160,
    height: 160,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  metadata: { gap: 2 },
  genreGrid: {
    paddingHorizontal: 24,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  genreTile: {
    flexBasis: '47%',
    flexGrow: 1,
    minHeight: 96,
    justifyContent: 'flex-end',
    padding: 12,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  trackList: { paddingHorizontal: 24, gap: 4 },
  trackPlay: {
    flex: 1,
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  track: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 8 },
  trackArt: { width: 48, height: 48, borderRadius: radius.md },
  trackText: { flex: 1, gap: 2 },
  premiumBadge: {
    backgroundColor: colors.primaryTint,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.sm,
  },
  lock: { width: 12, height: 12 },
  more: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
