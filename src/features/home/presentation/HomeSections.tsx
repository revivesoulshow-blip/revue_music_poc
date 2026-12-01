import { useId, type ReactNode } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { colors, radius } from '../../../theme';
import {
  featuredRelease,
  genres,
  popularTracks,
  type Cover,
} from '../homeCatalog';
import { type } from './homeStyles';

type ShadeStop = readonly [offset: number, opacity: number];

export function Shade({ stops }: { stops: readonly ShadeStop[] }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            {stops.map(([offset, opacity]) => (
              <Stop
                key={offset}
                offset={offset}
                stopColor={colors.background}
                stopOpacity={opacity}
              />
            ))}
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

function CoverBackdrop({
  artwork,
  stops,
}: {
  artwork: Cover['artwork'];
  stops: readonly ShadeStop[];
}) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Image
        source={artwork}
        style={styles.backdrop}
        resizeMode="cover"
        accessible={false}
      />
      <Shade stops={stops} />
    </View>
  );
}

export function FeaturedRelease() {
  return (
    <View style={styles.hero}>
      <CoverBackdrop
        artwork={featuredRelease.artwork}
        stops={[
          [0, 0],
          [0.45, 0.15],
          [1, 0.92],
        ]}
      />
      <View style={styles.newBadge}>
        <Text style={[type.overline, styles.newLabel]}>NEW</Text>
      </View>
      <Text style={[type.overline, styles.releaseLabel]}>
        NEW RELEASE · ALBUM
      </Text>
      <Text accessibilityRole="header" style={type.title}>
        {featuredRelease.title}
      </Text>
      <Text style={type.callout}>{featuredRelease.subtitle}</Text>
      <View
        accessible
        accessibilityRole="button"
        accessibilityLabel={`Play ${featuredRelease.title}`}
        accessibilityState={{ disabled: true }}
        style={[styles.disc, styles.heroDisc]}
      >
        <Image
          source={require('../assets/play-hero.png')}
          style={styles.icon20}
          accessible={false}
        />
      </View>
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeading}>
        <Text
          accessibilityRole="header"
          style={[type.section, styles.sectionTitle]}
        >
          {title}
        </Text>
        <View
          accessible
          accessibilityRole="button"
          accessibilityLabel={`See all ${title.toLowerCase()}`}
          accessibilityState={{ disabled: true }}
          style={styles.seeAll}
        >
          <Text style={[type.callout, styles.seeAllLabel]}>See all</Text>
          <Image
            source={require('../assets/chevron-section.png')}
            style={styles.chevron}
            accessible={false}
          />
        </View>
      </View>
      {children}
    </View>
  );
}

export function CoverCarousel({
  title,
  items,
  playlist,
}: {
  title: string;
  items: Cover[];
  playlist?: boolean;
}) {
  return (
    <Section title={title}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.carousel}
      >
        {items.map(item => (
          <View key={item.title} style={styles.album}>
            <View style={styles.cover}>
              <Image
                source={item.artwork}
                style={styles.backdrop}
                accessible={false}
              />
              <View
                accessible
                accessibilityRole="button"
                accessibilityLabel={`Play ${item.title}`}
                accessibilityState={{ disabled: true }}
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
              </View>
            </View>
            <View style={styles.metadata}>
              <Text numberOfLines={1} style={type.strong}>
                {item.title}
              </Text>
              <Text numberOfLines={1} style={type.caption}>
                {item.subtitle}
              </Text>
            </View>
          </View>
        ))}
      </ScrollView>
    </Section>
  );
}

export function GenreGrid() {
  return (
    <Section title="Browse by Genre">
      <View style={styles.genreGrid}>
        {genres.map(genre => (
          <View
            key={genre.title}
            accessible
            accessibilityRole="button"
            accessibilityLabel={genre.title}
            accessibilityState={{ disabled: true }}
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
          </View>
        ))}
      </View>
    </Section>
  );
}

export function PopularTracks({ premium }: { premium: boolean }) {
  return (
    <Section title="Popular Tracks">
      <View style={styles.trackList}>
        {popularTracks.map(track => (
          <View key={track.title} style={styles.track}>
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
            <View
              accessible
              accessibilityRole="button"
              accessibilityLabel={`More options for ${track.title}`}
              accessibilityState={{ disabled: true }}
              style={styles.more}
            >
              <Image
                source={require('../assets/more-row.png')}
                style={styles.icon20}
                accessible={false}
              />
            </View>
          </View>
        ))}
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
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
