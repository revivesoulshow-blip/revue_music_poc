import { useState, type ReactNode } from 'react';
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  discoveryGenre,
  discoveryGenres,
  discoverySections,
  filterReleases,
  rankedTracks,
  releaseFilters,
  type ReleaseFilter,
} from '../../../catalog/discoveryCatalog';
import type { Cover } from '../../../catalog/previewCatalog';
import { CoverBackdrop } from '../../../components/CoverBackdrop';
import { colors, radius } from '../../../theme';
import {
  DetailIcon,
  shareCatalogue,
} from '../../catalogDetails/presentation/DetailControls';
import { type } from '../../home/presentation/homeStyles';
import { useLocalLibrary } from '../../library/LocalLibrary';
import { previewSongId } from '../../library/libraryData';
import type { BrowseRoute, DiscoveryRoute } from '../discoveryRoutes';

type Props = {
  route: DiscoveryRoute;
  topInset: number;
  bottomInset: number;
  onBack: () => void;
  onOpen: (route: BrowseRoute) => void;
};

export function DiscoveryScreen({
  route,
  topInset,
  bottomInset,
  onBack,
  onOpen,
}: Props) {
  const genre =
    route.kind === 'genre' ? discoveryGenre(route.title) : undefined;
  return (
    <ScrollView
      style={styles.screen}
      showsVerticalScrollIndicator={false}
      automaticallyAdjustContentInsets={false}
      contentContainerStyle={{ paddingBottom: bottomInset + 140 }}
    >
      {genre ? (
        <GenrePage
          genre={genre}
          top={topInset}
          onBack={onBack}
          onOpen={onOpen}
        />
      ) : (
        <>
          <View style={[styles.backBar, { paddingTop: topInset + 4 }]}>
            <View style={styles.backDisc}>
              <BackButton onBack={onBack} />
            </View>
          </View>
          {route.kind === 'genres' && <AllGenres onOpen={onOpen} />}
          {route.kind === 'newReleases' && (
            <NewReleases genre={route.genre} onOpen={onOpen} />
          )}
          {route.kind === 'popularTracks' && (
            <PopularTracks genre={route.genre} />
          )}
        </>
      )}
    </ScrollView>
  );
}

function BackButton({ onBack }: { onBack: () => void }) {
  return (
    <DetailIcon
      name="Back"
      circle
      image={require('../../library/assets/back.png')}
      size={22}
      onPress={onBack}
    />
  );
}

function PageTitle({
  title,
  subtitle,
  eyebrow,
}: {
  title: string;
  subtitle: string;
  eyebrow?: string;
}) {
  return (
    <View style={styles.titleBlock}>
      {!!eyebrow && (
        <Text style={[type.overline, styles.amber]}>{eyebrow}</Text>
      )}
      <Text accessibilityRole="header" style={type.title}>
        {title}
      </Text>
      <Text style={styles.body}>{subtitle}</Text>
    </View>
  );
}

function AllGenres({ onOpen }: Pick<Props, 'onOpen'>) {
  return (
    <>
      <PageTitle
        eyebrow="DISCOVER"
        title="All genres"
        subtitle="16 genres, from Gospel to Zydeco."
      />
      <View style={[styles.grid, styles.genreGrid]}>
        {discoveryGenres.map(genre => (
          <Pressable
            key={genre.title}
            style={styles.genreTile}
            onPress={() => onOpen({ kind: 'genre', title: genre.title })}
            accessibilityRole="link"
          >
            <CoverBackdrop
              artwork={genre.artwork}
              stops={[
                [0, 0.1],
                [1, 0.8],
              ]}
            />
            <Text style={styles.genreLabel}>{genre.title}</Text>
          </Pressable>
        ))}
      </View>
    </>
  );
}

function GenrePage({
  genre,
  top,
  onBack,
  onOpen,
}: Pick<Props, 'onBack' | 'onOpen'> & {
  genre: (typeof discoveryGenres)[number];
  top: number;
}) {
  const content = discoverySections(genre.title);

  return (
    <>
      <View style={styles.hero}>
        <CoverBackdrop
          artwork={genre.artwork}
          stops={[
            [0, 0.3],
            [0.45, 0.2],
            [0.85, 0.9],
            [1, 1],
          ]}
        />
        <View style={[styles.heroBack, { top: top + 4 }]}>
          <BackButton onBack={onBack} />
        </View>
        <Text style={[type.overline, styles.amber]}>GENRE</Text>
        <Text
          accessibilityRole="header"
          style={styles.heroTitle}
          adjustsFontSizeToFit
          numberOfLines={2}
        >
          {genre.title}
        </Text>
        <View style={styles.heroActions}>
          <Text style={[type.callout, styles.fluid]}>{content?.counts}</Text>
          <DetailIcon
            name={`Shuffle ${genre.title}`}
            image={require('../../catalogDetails/assets/shuffle.png')}
            size={24}
          />
          <PlayDisc title={genre.title} large />
        </View>
      </View>
      {content?.new.length ? (
        <Section
          title={`New in ${genre.title}`}
          onSeeAll={() => onOpen({ kind: 'newReleases', genre: genre.title })}
        >
          <ReleaseGrid
            items={filterReleases('All', genre.title)}
            onOpen={onOpen}
            carousel
          />
        </Section>
      ) : null}
      {content?.playlist && (
        <Section title="Featured playlist" unavailable>
          <View style={styles.playlist}>
            <CoverBackdrop
              artwork={genre.artwork}
              stops={[
                [0, 0],
                [0.45, 0.15],
                [1, 0.92],
              ]}
            />
            <Text style={[type.overline, styles.amber]}>PLAYLIST</Text>
            <Text style={type.section}>{content.playlist.title}</Text>
            <Text style={type.caption}>
              {content.playlist.subtitle.replace('Playlist · ', '')}
            </Text>
          </View>
        </Section>
      )}
      {content?.popular.length ? (
        <Section
          title="Popular in this genre"
          onSeeAll={() => onOpen({ kind: 'popularTracks', genre: genre.title })}
        >
          <TrackList tracks={content.popular} />
        </Section>
      ) : null}
      {!content && (
        <Text style={[styles.body, styles.empty]}>
          No releases or tracks are available in the preview for this genre.
        </Text>
      )}
    </>
  );
}

function Section({
  title,
  children,
  onSeeAll,
  unavailable,
}: {
  title: string;
  children: ReactNode;
  onSeeAll?: () => void;
  unavailable?: boolean;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeading}>
        <Text accessibilityRole="header" style={[type.section, styles.fluid]}>
          {title}
        </Text>
        {(onSeeAll || unavailable) && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`See all ${title.toLowerCase()}`}
            accessibilityState={{ disabled: unavailable }}
            disabled={unavailable}
            hitSlop={8}
            onPress={onSeeAll}
            style={styles.seeAll}
          >
            <Text style={[type.callout, styles.amber]}>See all</Text>
            <Image
              source={require('../../home/assets/chevron-section.png')}
              style={styles.chevron}
              accessible={false}
            />
          </Pressable>
        )}
      </View>
      {children}
    </View>
  );
}

function NewReleases({
  genre,
  onOpen,
}: Pick<Props, 'onOpen'> & { genre?: string }) {
  const [filter, setFilter] = useState<ReleaseFilter>('All');
  const filters = genre ? releaseFilters.slice(0, 3) : releaseFilters;
  const items = filterReleases(filter, genre);
  return (
    <>
      <PageTitle
        title={genre ? `New in ${genre}` : 'New Releases'}
        subtitle="Fresh from RSM artists this month."
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filters}
      >
        {filters.map(item => (
          <Pressable
            key={item}
            style={[styles.chip, filter === item && styles.selectedChip]}
            accessibilityRole="button"
            accessibilityState={{ selected: filter === item }}
            onPress={() => setFilter(item)}
          >
            <Text
              style={[
                type.callout,
                styles.chipText,
                filter === item && styles.selectedLabel,
              ]}
            >
              {item}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      {items.length ? (
        <View style={styles.inset}>
          <ReleaseGrid items={items} onOpen={onOpen} />
        </View>
      ) : (
        <Text style={[styles.body, styles.empty]}>
          No releases match this filter.
        </Text>
      )}
    </>
  );
}

function ReleaseGrid({
  items,
  onOpen,
  carousel,
}: Pick<Props, 'onOpen'> & { items: Cover[]; carousel?: boolean }) {
  const { width } = useWindowDimensions();
  const tileWidth = carousel ? 160 : (width - 48 - 22) / 2;
  const tiles = items.map(item => (
    <View key={item.title} style={{ width: tileWidth }}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`Open release ${item.title}`}
        onPress={() => onOpen({ kind: 'album', title: item.title })}
        style={styles.releaseLink}
      >
        <Image
          source={item.artwork}
          style={[styles.releaseCover, { width: tileWidth, height: tileWidth }]}
          accessible={false}
        />
        <Text style={type.strong} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={type.caption} numberOfLines={1}>
          {item.subtitle}
        </Text>
      </Pressable>
      <View style={[styles.releasePlay, { top: tileWidth - 50 }]}>
        <PlayDisc title={item.title} />
      </View>
    </View>
  ));

  return carousel ? (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.releaseRow}
    >
      {tiles}
    </ScrollView>
  ) : (
    <View style={styles.releaseGrid}>{tiles}</View>
  );
}

function PlayDisc({ title, large }: { title: string; large?: boolean }) {
  return (
    <View
      accessible
      accessibilityRole="button"
      accessibilityLabel={`Play ${title}`}
      accessibilityState={{ disabled: true }}
      style={[styles.disc, large && styles.largeDisc]}
    >
      <Image
        source={
          large
            ? require('../assets/play.png')
            : require('../../home/assets/play-small.png')
        }
        style={large ? styles.playLarge : styles.playSmall}
        accessible={false}
      />
    </View>
  );
}

function PopularTracks({ genre }: { genre?: string }) {
  const tracks = genre ? discoverySections(genre)?.popular ?? [] : rankedTracks;
  return (
    <>
      <PageTitle
        title={genre ? `Popular in ${genre}` : 'Popular Tracks'}
        subtitle={
          genre
            ? 'Tracks in this genre.'
            : 'Most played on Revive Soul Music this week.'
        }
      />
      <View style={styles.ranked}>
        <TrackList tracks={tracks} ranked />
      </View>
    </>
  );
}

function TrackList({ tracks, ranked }: { tracks: Cover[]; ranked?: boolean }) {
  const library = useLocalLibrary();

  function showOptions(track: Cover) {
    const id = previewSongId(track.title);
    const favorite = library.data.songs.includes(id);
    Alert.alert(track.title, track.subtitle, [
      {
        text: favorite ? 'Remove from Favorites' : 'Add to Favorites',
        onPress: () => library.toggle('songs', id),
      },
      {
        text: 'Share',
        onPress: () => shareCatalogue(track.title, track.subtitle),
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  return (
    <View>
      {tracks.map((track, index) => (
        <View key={track.title} style={styles.track}>
          {ranked && (
            <Text
              accessibilityLabel={`Rank ${index + 1}`}
              style={[type.strong, styles.rank, index < 3 && styles.amber]}
            >
              {index + 1}
            </Text>
          )}
          <Image
            source={track.artwork}
            style={styles.trackCover}
            accessible={false}
          />
          <View style={styles.fluid}>
            <Text numberOfLines={1} style={type.strong}>
              {track.title}
            </Text>
            <Text numberOfLines={1} style={type.caption}>
              {track.subtitle}
            </Text>
          </View>
          <DetailIcon
            name={`More options for ${track.title}`}
            image={require('../../catalogDetails/assets/track-more.png')}
            size={20}
            onPress={() => showOptions(track)}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  fluid: { flex: 1 },
  inset: { paddingHorizontal: 24 },
  amber: { color: colors.primaryLight },
  backBar: { paddingHorizontal: 16 },
  backDisc: {
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    backgroundColor: colors.card,
  },
  titleBlock: { paddingHorizontal: 24, marginTop: 12, gap: 2 },
  body: {
    color: colors.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 15,
    lineHeight: 22,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  genreGrid: { marginHorizontal: 24, marginTop: 20 },
  genreTile: {
    flexBasis: '47%',
    flexGrow: 1,
    minHeight: 96,
    justifyContent: 'flex-end',
    padding: 14,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  genreLabel: {
    color: colors.text,
    fontFamily: 'Inter-SemiBold',
    fontSize: 17,
    lineHeight: 22,
  },
  hero: {
    minHeight: 330,
    justifyContent: 'flex-end',
    paddingHorizontal: 24,
    paddingBottom: 10,
    paddingTop: 110,
    gap: 4,
  },
  heroBack: { position: 'absolute', left: 14, zIndex: 1 },
  heroTitle: {
    color: colors.text,
    fontFamily: 'Inter-Bold',
    fontSize: 40,
    lineHeight: 46,
    letterSpacing: -0.8,
  },
  heroActions: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  section: { paddingHorizontal: 24, marginTop: 20, gap: 12 },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  seeAll: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  chevron: { height: 16, width: 16 },
  playlist: {
    minHeight: 180,
    justifyContent: 'flex-end',
    borderRadius: radius.xl,
    padding: 18,
    overflow: 'hidden',
  },
  filters: { paddingHorizontal: 24, gap: 8, paddingTop: 16, paddingBottom: 20 },
  chip: {
    minHeight: 36,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: '#63636b',
    backgroundColor: colors.card,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  selectedChip: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipText: { color: colors.text },
  selectedLabel: { color: colors.onPrimary },
  releaseGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 22,
    rowGap: 20,
  },
  releaseRow: { gap: 14 },
  releaseLink: { gap: 2 },
  releaseCover: {
    borderRadius: radius.lg,
    marginBottom: 6,
  },
  releasePlay: { position: 'absolute', right: 10 },
  disc: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  largeDisc: { width: 56, height: 56 },
  playLarge: { width: 24, height: 24 },
  playSmall: { width: 18.182, height: 18.182 },
  ranked: { marginHorizontal: 24, marginTop: 18 },
  track: { flexDirection: 'row', minHeight: 64, alignItems: 'center', gap: 8 },
  rank: { color: colors.textMuted, width: 24, textAlign: 'center' },
  trackCover: { height: 48, width: 48, borderRadius: radius.md },
  empty: { paddingHorizontal: 24, marginTop: 20 },
});
