import { CatalogTrackOptions } from '../../catalogDetails/presentation/CatalogTrackOptions';
import { useState, type ReactNode } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useCatalog, type CatalogLoad } from '../../../catalog/CatalogProvider';
import {
  filterReleaseList,
  type Cover,
  type GenrePage as GenreContent,
  type GenreRef,
  type ReleaseList,
  type TrackCover,
} from '../../../catalog/catalogTypes';
import { CatalogStatus } from '../../states/presentation/CatalogStatus';
import { CoverBackdrop } from '../../../components/CoverBackdrop';
import { colors, radius } from '../../../theme';
import { usePlayCatalogue } from '../../player/CataloguePlayback';
import { DetailIcon } from '../../catalogDetails/presentation/DetailControls';
import { type } from '../../home/presentation/homeStyles';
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
  return (
    <ScrollView
      style={styles.screen}
      showsVerticalScrollIndicator={false}
      automaticallyAdjustContentInsets={false}
      contentContainerStyle={{ paddingBottom: bottomInset + 140 }}
    >
      {route.kind === 'genre' ? (
        <GenreLoader
          genre={{ title: route.title, id: route.id }}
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
          {route.kind === 'playlists' && <Playlists onOpen={onOpen} />}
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

const shortGenre = (title = '') => title.split(' / ')[0];

function AllGenres({ onOpen }: Pick<Props, 'onOpen'>) {
  const load = useCatalog('genres', source => source.genres());
  const genres = load.data ?? [];
  return (
    <>
      <PageTitle
        eyebrow="DISCOVER"
        title="All genres"
        subtitle={
          genres.length > 1
            ? `${genres.length} genres, from ${shortGenre(
                genres[0].title,
              )} to ${shortGenre(genres[genres.length - 1].title)}.`
            : 'Every genre on Revive Soul Music.'
        }
      />
      <CatalogStatus
        load={load}
        missing={{ title: 'No genres yet', message: '' }}
      >
        {() => null}
      </CatalogStatus>
      <View style={[styles.grid, styles.genreGrid]}>
        {genres.map(genre => (
          <Pressable
            key={genre.id ?? genre.title}
            style={styles.genreTile}
            onPress={() =>
              onOpen({ kind: 'genre', title: genre.title, id: genre.id })
            }
            accessibilityRole="link"
          >
            <CoverBackdrop
              artwork={genre.artwork}
              fallback={genre.fallback}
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

function GenreLoader({
  genre,
  top,
  onBack,
  onOpen,
}: Pick<Props, 'onBack' | 'onOpen'> & { genre: GenreRef; top: number }) {
  const load = useCatalog(`genre:${genre.id ?? genre.title}`, source =>
    source.genre(genre),
  );
  if (load.status === 'ready' && load.data)
    return (
      <GenrePage
        content={load.data}
        top={top}
        onBack={onBack}
        onOpen={onOpen}
      />
    );
  return (
    <>
      <View style={[styles.backBar, { paddingTop: top + 4 }]}>
        <View style={styles.backDisc}>
          <BackButton onBack={onBack} />
        </View>
      </View>
      <CatalogStatus
        load={load}
        missing={{
          title: 'Genre not found',
          message: `“${genre.title}” isn’t in the catalogue right now.`,
        }}
      >
        {() => null}
      </CatalogStatus>
    </>
  );
}

function GenrePage({
  content,
  top,
  onBack,
  onOpen,
}: Pick<Props, 'onBack' | 'onOpen'> & {
  content: GenreContent;
  top: number;
}) {
  const { genre, playlist } = content;
  const ref = { title: genre.title, id: genre.id };

  const catalogue = usePlayCatalogue();
  return (
    <>
      <View style={styles.hero}>
        <CoverBackdrop
          artwork={genre.artwork}
          fallback={genre.fallback}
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
          <Text style={[type.callout, styles.fluid]}>{content.counts}</Text>
          <DetailIcon
            name={`Shuffle ${genre.title}`}
            image={require('../../catalogDetails/assets/shuffle.png')}
            size={24}
            onPress={() => catalogue.genre(ref, { shuffle: true })}
          />
          <PlayDisc
            title={genre.title}
            large
            onPlay={() => catalogue.genre(ref)}
          />
        </View>
      </View>
      {content.releases.length ? (
        <Section
          title={`New in ${genre.title}`}
          onSeeAll={() => onOpen({ kind: 'newReleases', genre: ref })}
        >
          <ReleaseGrid items={content.releases} onOpen={onOpen} carousel />
        </Section>
      ) : null}
      {playlist && (
        <Section
          title="Featured playlist"
          onSeeAll={() => onOpen({ kind: 'playlists' })}
        >
          <Pressable
            accessibilityRole="link"
            onPress={() =>
              onOpen({
                kind: 'playlist',
                title: playlist.title,
                id: playlist.id,
              })
            }
            style={styles.playlist}
          >
            <CoverBackdrop
              artwork={genre.artwork}
              fallback={genre.fallback}
              stops={[
                [0, 0],
                [0.45, 0.15],
                [1, 0.92],
              ]}
            />
            <Text style={[type.overline, styles.amber]}>PLAYLIST</Text>
            <Text style={type.section}>{playlist.title}</Text>
            <Text style={type.caption}>
              {playlist.subtitle.replace('Playlist · ', '')}
            </Text>
          </Pressable>
        </Section>
      )}
      {content.popular.length ? (
        <Section
          title="Popular in this genre"
          onSeeAll={() => onOpen({ kind: 'popularTracks', genre: ref })}
        >
          <TrackList tracks={content.popular} />
        </Section>
      ) : null}
      {!content.releases.length && !content.popular.length && (
        <Text style={[styles.body, styles.empty]}>
          No releases or tracks in this genre yet.
        </Text>
      )}
    </>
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
        <Text accessibilityRole="header" style={[type.section, styles.fluid]}>
          {title}
        </Text>
        {onSeeAll && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`See all ${title.toLowerCase()}`}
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
}: Pick<Props, 'onOpen'> & { genre?: GenreRef }) {
  const load = useCatalog(
    `releases:${genre?.id ?? genre?.title ?? ''}`,
    source => source.releases(genre),
  );
  return (
    <>
      <PageTitle
        title={genre ? `New in ${genre.title}` : 'New Releases'}
        subtitle="Fresh from RSM artists."
      />
      <FilteredGrid
        load={load}
        onOpen={onOpen}
        empty="No releases match this filter."
      />
    </>
  );
}

function Playlists({ onOpen }: Pick<Props, 'onOpen'>) {
  const load = useCatalog('playlists', source => source.playlists());
  return (
    <>
      <PageTitle
        title="Playlists"
        subtitle="Collections to play and explore."
      />
      <FilteredGrid
        load={load}
        onOpen={onOpen}
        playlist
        empty="No playlists to show yet."
      />
    </>
  );
}

// Filter chips above a grid of covers. The first chip starts selected.
function FilteredGrid({
  load,
  onOpen,
  playlist,
  empty,
}: Pick<Props, 'onOpen'> & {
  load: CatalogLoad<ReleaseList>;
  playlist?: boolean;
  empty: string;
}) {
  const [chosen, setFilter] = useState<string>();
  const filters = load.data?.filters ?? [];
  const filter = chosen ?? filters[0] ?? 'All';
  const items = load.data ? filterReleaseList(load.data, filter) : [];
  return (
    <>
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
      {load.status !== 'ready' ? (
        <CatalogStatus load={load} missing={{ title: '', message: '' }}>
          {() => null}
        </CatalogStatus>
      ) : items.length ? (
        <View style={styles.inset}>
          <ReleaseGrid items={items} onOpen={onOpen} playlist={playlist} />
        </View>
      ) : (
        <Text style={[styles.body, styles.empty]}>{empty}</Text>
      )}
    </>
  );
}

function ReleaseGrid({
  items,
  onOpen,
  carousel,
  playlist,
}: Pick<Props, 'onOpen'> & {
  items: Cover[];
  carousel?: boolean;
  playlist?: boolean;
}) {
  const { width } = useWindowDimensions();
  const catalogue = usePlayCatalogue();
  const tileWidth = carousel ? 160 : (width - 48 - 22) / 2;
  const tiles = items.map(item => (
    <View key={item.id ?? item.title} style={{ width: tileWidth }}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`Open ${playlist ? 'playlist' : 'release'} ${
          item.title
        }`}
        onPress={() =>
          onOpen({
            kind: playlist ? 'playlist' : 'album',
            title: item.title,
            id: item.id,
          })
        }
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
        <PlayDisc
          title={item.title}
          onPlay={() =>
            playlist ? catalogue.playlist(item) : catalogue.album(item)
          }
        />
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

function PlayDisc({
  title,
  large,
  onPlay,
}: {
  title: string;
  large?: boolean;
  onPlay: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Play ${title}`}
      onPress={event => {
        event.stopPropagation();
        onPlay();
      }}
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
    </Pressable>
  );
}

function PopularTracks({ genre }: { genre?: GenreRef }) {
  const load = useCatalog(`ranked:${genre?.id ?? genre?.title ?? ''}`, source =>
    source.rankedTracks(genre),
  );
  return (
    <>
      <PageTitle
        title={genre ? `Popular in ${genre.title}` : 'Popular Tracks'}
        subtitle={
          genre ? 'Tracks in this genre.' : 'Most played on Revive Soul Music.'
        }
      />
      {load.status === 'ready' ? (
        <View style={styles.ranked}>
          <TrackList tracks={load.data} ranked />
        </View>
      ) : (
        <CatalogStatus load={load} missing={{ title: '', message: '' }}>
          {() => null}
        </CatalogStatus>
      )}
    </>
  );
}

function TrackList({
  tracks,
  ranked,
}: {
  tracks: TrackCover[];
  ranked?: boolean;
}) {
  const catalogue = usePlayCatalogue();
  const [options, setOptions] = useState<Cover>();

  return (
    <View>
      {tracks.map((track, index) => (
        <View key={track.id ?? track.title} style={styles.track}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Play ${track.title} by ${track.subtitle}`}
            onPress={() => catalogue.tracks(tracks, { start: index })}
            style={styles.trackPlay}
          >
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
          </Pressable>
          <DetailIcon
            name={`More options for ${track.title}`}
            image={require('../../catalogDetails/assets/track-more.png')}
            size={20}
            onPress={() => setOptions(track)}
          />
        </View>
      ))}
      {options && (
        <CatalogTrackOptions
          track={options}
          onClose={() => setOptions(undefined)}
        />
      )}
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
  trackPlay: {
    flex: 1,
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  track: { flexDirection: 'row', minHeight: 64, alignItems: 'center', gap: 8 },
  rank: { color: colors.textMuted, width: 24, textAlign: 'center' },
  trackCover: { height: 48, width: 48, borderRadius: radius.md },
  empty: { paddingHorizontal: 24, marginTop: 20 },
});
