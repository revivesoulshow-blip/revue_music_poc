import { useToast } from '../../../components/Toast';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  BackHandler,
  Image,
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { colors, radius } from '../../../theme';
import type {
  CatalogRoute,
  GenreRef,
  SearchIndex,
} from '../../../catalog/catalogTypes';
import { useCatalog, useCatalogSource } from '../../../catalog/CatalogProvider';
import { CatalogTrackOptions } from '../../catalogDetails/presentation/CatalogTrackOptions';
import { CoverBackdrop } from '../../../components/CoverBackdrop';
import {
  describe,
  filters,
  findRecent,
  resultKey,
  sampleRecents,
  searchCatalog,
  type SearchFilter,
  type SearchItem,
} from '../searchCatalog';
import { useRecentSearches } from '../useRecentSearches';

type Props = {
  premium: boolean;
  bottomInset: number;
  keyboardVisible: boolean;
  foreground: boolean;
  onOpen: (route: CatalogRoute) => void;
  onBack: () => void;
  onBrowseGenres: () => void;
  onOpenGenre: (genre: GenreRef) => void;
};

export function SearchScreen({
  premium,
  bottomInset,
  keyboardVisible,
  foreground,
  onOpen,
  onBack,
  onBrowseGenres,
  onOpenGenre,
}: Props) {
  const toast = useToast();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [filter, setFilter] = useState<SearchFilter>('All');
  const [locked, setLocked] = useState<SearchItem>();
  const [trackOptions, setTrackOptions] = useState<SearchItem>();
  const search = useCatalog('search', source => source.searchIndex());
  const index = search.data;
  // Only the design preview starts with example searches.
  const { recent, remember, clear } = useRecentSearches(
    useCatalogSource().kind === 'preview' ? sampleRecents : [],
  );
  const active = focused || query.length > 0;
  const term = query.trim();
  const scrollBottom = keyboardVisible ? 24 : bottomInset + 142;
  const matches = useMemo(
    () => (index ? searchCatalog(term, 'All', index) : []),
    [term, index],
  );
  const genreRef = (title: string): GenreRef =>
    index?.genres.find(genre => genre.title === title) ?? { title };
  const chosen =
    filter === 'All' ? matches : matches.filter(match => match.kind === filter);

  function change(value: string) {
    setQuery(value);
    setFilter('All');
  }

  function choose(value: string) {
    change(value);
    remember(value);
    input.current?.blur();
    Keyboard.dismiss();
    scroll.current?.scrollTo({ y: 0, animated: false });
  }

  function cancel() {
    change('');
    input.current?.blur();
    Keyboard.dismiss();
    scroll.current?.scrollTo({ y: 0, animated: false });
  }

  useEffect(() => {
    if (!foreground) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (query || focused) {
        setQuery('');
        setFilter('All');
        input.current?.blur();
        return true;
      }
      onBack();
      return true;
    });
    return () => back.remove();
  }, [query, focused, foreground, onBack]);

  function deferResult(item: SearchItem) {
    Keyboard.dismiss();
    input.current?.blur();
    remember(item.title);
    toast.defer(
      item.kind === 'Playlists' ? 'Featured playlists' : 'Catalogue playback',
    );
  }

  function openResult(item: SearchItem) {
    if (item.premium && !premium) {
      openPremium(item);
      return;
    }
    if (item.kind !== 'Albums' && item.kind !== 'Artists') {
      deferResult(item);
      return;
    }
    Keyboard.dismiss();
    input.current?.blur();
    remember(item.title);
    onOpen({
      kind: item.kind === 'Albums' ? 'album' : 'artist',
      title: item.title,
      id: item.id,
    });
  }

  function openRecent(title: string) {
    const item = index && findRecent(title, index);
    if (item?.kind === 'Albums' || item?.kind === 'Artists') openResult(item);
    else choose(title);
  }

  function openPremium(item: SearchItem) {
    Keyboard.dismiss();
    input.current?.blur();
    remember(term);
    setLocked(item);
  }

  return (
    <View style={styles.screen}>
      {!active && (
        <Text
          accessibilityRole="header"
          style={[styles.title, styles.pageTitle]}
        >
          Search
        </Text>
      )}
      <View style={styles.fieldRow}>
        <View style={[styles.field, active && styles.fieldActive]}>
          <Image
            source={
              active
                ? require('../assets/field-active.png')
                : require('../assets/field-idle.png')
            }
            style={styles.fieldIcon}
            accessible={false}
          />
          <TextInput
            ref={input}
            accessibilityLabel="Search catalogue"
            value={query}
            onChangeText={change}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onSubmitEditing={event => {
              const submitted = event.nativeEvent.text;
              setQuery(submitted);
              remember(submitted);
              input.current?.blur();
            }}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            keyboardAppearance="dark"
            selectionColor={colors.primary}
            placeholder="Artists, songs or albums"
            placeholderTextColor="#909099"
            style={[styles.body, styles.input]}
          />
        </View>
        {active && (
          <Pressable accessibilityRole="button" onPress={cancel} hitSlop={8}>
            <Text style={styles.callout}>Cancel</Text>
          </Pressable>
        )}
      </View>
      <ScrollView
        ref={scroll}
        showsVerticalScrollIndicator={false}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingBottom: scrollBottom,
        }}
      >
        {!term ? (
          <View style={styles.idle}>
            {recent.length > 0 && (
              <View style={styles.inset}>
                <SectionHeading
                  title="Recent searches"
                  action="Clear"
                  onAction={clear}
                />
                {recent.map(title => (
                  <RecentRow
                    key={title}
                    title={title}
                    index={index}
                    onPress={() => openRecent(title)}
                  />
                ))}
              </View>
            )}
            <View style={[styles.inset, styles.genres]}>
              <SectionHeading
                title="Browse by Genre"
                action="See all"
                onAction={onBrowseGenres}
              />
              <View style={styles.grid}>
                {(index?.genres ?? []).slice(0, 4).map(genre => (
                  <Pressable
                    key={genre.id ?? genre.title}
                    accessibilityRole="button"
                    onPress={() => onOpenGenre(genre)}
                    style={styles.genre}
                  >
                    <CoverBackdrop
                      artwork={genre.artwork}
                      stops={[
                        [0, 0.1],
                        [1, 0.8],
                      ]}
                    />
                    <Text style={styles.headline}>{genre.title}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </View>
        ) : (
          <>
            {!!matches.length && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.filters}
              >
                {filters.map(item => (
                  <Chip
                    key={item}
                    title={item}
                    selected={item === filter}
                    onPress={() => setFilter(item)}
                  />
                ))}
              </ScrollView>
            )}
            {!index ? (
              <View style={styles.empty}>
                <Text
                  accessibilityRole="header"
                  style={[styles.heading, styles.center]}
                >
                  {search.status === 'error'
                    ? 'Search isn’t available right now'
                    : 'Loading the catalogue…'}
                </Text>
                {search.status === 'error' && (
                  <>
                    <Text style={[styles.body, styles.emptyDescription]}>
                      Check your connection and try again.
                    </Text>
                    <View style={styles.suggestions}>
                      <Chip title="Try again" onPress={search.retry} />
                    </View>
                  </>
                )}
              </View>
            ) : chosen.length ? (
              <SearchResults
                items={chosen}
                term={term}
                filter={filter}
                premium={premium}
                onFilter={setFilter}
                onPremium={openPremium}
                onOpen={openResult}
                onTrackOptions={item => {
                  input.current?.blur();
                  Keyboard.dismiss();
                  setTrackOptions(item);
                }}
                onPlay={item =>
                  item.premium && !premium
                    ? openPremium(item)
                    : deferResult(item)
                }
              />
            ) : (
              <View style={styles.empty}>
                <View style={styles.emptyIcon}>
                  <Image
                    source={require('../assets/empty-search.png')}
                    style={styles.emptyGlyph}
                    accessible={false}
                  />
                </View>
                <Text
                  accessibilityRole="header"
                  style={[styles.heading, styles.center]}
                >
                  No results for “{term}”
                </Text>
                <Text style={[styles.body, styles.emptyDescription]}>
                  Check the spelling, or try an artist, song or album name.
                </Text>
                <Text style={[styles.overline, styles.tryGenre]}>
                  TRY A GENRE
                </Text>
                <View style={styles.suggestions}>
                  {index.suggestedGenres.map(genre => (
                    <Chip
                      key={genre}
                      title={genre}
                      onPress={() => {
                        input.current?.blur();
                        Keyboard.dismiss();
                        onOpenGenre(genreRef(genre));
                      }}
                    />
                  ))}
                </View>
              </View>
            )}
          </>
        )}
      </ScrollView>
      {trackOptions && (
        <CatalogTrackOptions
          track={trackOptions}
          onClose={() => setTrackOptions(undefined)}
        />
      )}
      {locked && (
        <PremiumSheet
          item={locked}
          bottomInset={bottomInset}
          onClose={() => setLocked(undefined)}
        />
      )}
    </View>
  );
}

function SectionHeading({
  title,
  action,
  onAction,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.sectionHeading}>
      <Text accessibilityRole="header" style={styles.heading}>
        {title}
      </Text>
      {!!action && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            action === 'See all' ? `See all ${title.toLowerCase()}` : action
          }
          hitSlop={8}
          onPress={onAction}
        >
          <Text style={[styles.callout, styles.amber]}>{action}</Text>
        </Pressable>
      )}
    </View>
  );
}

function Chip({
  title,
  onPress,
  selected,
}: {
  title: string;
  onPress: () => void;
  selected?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, selected && styles.selectedChip]}
    >
      <Text style={[styles.callout, selected && styles.selectedLabel]}>
        {title}
      </Text>
    </Pressable>
  );
}

function RecentRow({
  title,
  index,
  onPress,
}: {
  title: string;
  index?: SearchIndex;
  onPress: () => void;
}) {
  const item = index && findRecent(title, index);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={styles.recentRow}
    >
      {item ? (
        <Image
          source={item.artwork}
          style={[styles.rowArt, item.kind === 'Artists' && styles.round]}
          accessible={false}
        />
      ) : (
        <View style={styles.historyIcon}>
          <Image
            source={require('../assets/field-idle.png')}
            style={styles.fieldIcon}
            accessible={false}
          />
        </View>
      )}
      <View style={styles.rowContent}>
        <Text numberOfLines={1} style={styles.strong}>
          {title}
        </Text>
        {!!item && <Text style={styles.caption}>{describe(item)}</Text>}
      </View>
      <Image
        source={require('../assets/recent-chevron.png')}
        style={styles.chevron}
        accessible={false}
      />
    </Pressable>
  );
}

function SearchResults({
  items,
  term,
  filter,
  premium,
  onFilter,
  onPremium,
  onOpen,
  onPlay,
  onTrackOptions,
}: {
  items: SearchItem[];
  term: string;
  filter: SearchFilter;
  premium: boolean;
  onFilter: (filter: SearchFilter) => void;
  onPremium: (item: SearchItem) => void;
  onOpen: (item: SearchItem) => void;
  onPlay: (item: SearchItem) => void;
  onTrackOptions: (item: SearchItem) => void;
}) {
  const top =
    filter === 'All'
      ? items.find(item => item.kind === 'Albums') ?? items[0]
      : undefined;
  return (
    <View style={[styles.inset, styles.results]}>
      {!!top && (
        <View style={styles.resultGroup}>
          <SectionHeading title="Top result" />
          <View style={styles.topResult}>
            <Image
              source={top.artwork}
              style={styles.topArt}
              accessible={false}
            />
            <Pressable
              style={styles.rowContent}
              accessibilityRole={
                top.kind === 'Albums' || top.kind === 'Artists'
                  ? 'link'
                  : 'button'
              }
              accessibilityLabel={`Open ${top.title}`}
              onPress={() => onOpen(top)}
            >
              <Text numberOfLines={2} style={styles.headline}>
                {top.title}
              </Text>
              <Text numberOfLines={1} style={styles.caption}>
                {describe(top)}
              </Text>
            </Pressable>
            {top.kind !== 'Artists' && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Play ${top.title}`}
                onPress={() => onPlay(top)}
                style={styles.topPlay}
              >
                <Image
                  source={require('../../home/assets/play.png')}
                  style={styles.fieldIcon}
                  accessible={false}
                />
              </Pressable>
            )}
          </View>
        </View>
      )}
      {(['Songs', 'Artists', 'Albums', 'Playlists'] as const).map(kind => {
        const group = items.filter(
          item =>
            item.kind === kind &&
            (!top ||
              item.kind === 'Songs' ||
              resultKey(item) !== resultKey(top)),
        );
        if (!group.length) return null;
        const visible =
          filter === 'All' ? group.slice(0, kind === 'Artists' ? 4 : 3) : group;
        return (
          <View key={kind} style={styles.resultGroup}>
            <SectionHeading
              title={kind}
              action={
                filter === 'All' &&
                (kind === 'Songs' || group.length > visible.length)
                  ? 'See all'
                  : undefined
              }
              onAction={() => onFilter(kind)}
            />
            {kind === 'Artists' ? (
              <View style={styles.artists}>
                {visible.map(item => (
                  <Pressable
                    key={resultKey(item)}
                    style={styles.artist}
                    accessibilityRole="link"
                    accessibilityLabel={`Open artist ${item.title}`}
                    onPress={() => onOpen(item)}
                  >
                    <Image
                      source={item.artwork}
                      style={styles.artistArt}
                      accessible={false}
                    />
                    <Text
                      style={[styles.callout, styles.center]}
                      numberOfLines={2}
                    >
                      {item.title}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : (
              visible.map(item => (
                <ResultRow
                  key={resultKey(item)}
                  item={item}
                  query={term}
                  onOpen={() => onOpen(item)}
                  onTrackOptions={
                    item.kind === 'Songs'
                      ? () => onTrackOptions(item)
                      : undefined
                  }
                  onPremium={
                    !premium && item.premium ? () => onPremium(item) : undefined
                  }
                />
              ))
            )}
          </View>
        );
      })}
    </View>
  );
}

function ResultRow({
  item,
  query,
  onPremium,
  onOpen,
  onTrackOptions,
}: {
  item: SearchItem;
  query: string;
  onPremium?: () => void;
  onOpen: () => void;
  onTrackOptions?: () => void;
}) {
  const start = item.title.toLowerCase().indexOf(query.toLowerCase());
  const end = start + query.length;
  return (
    <View style={styles.resultRow}>
      <Pressable
        style={styles.resultAction}
        onPress={onPremium ?? onOpen}
        accessibilityRole={
          item.kind === 'Albums' && !onPremium ? 'link' : 'button'
        }
      >
        <Image source={item.artwork} style={styles.rowArt} accessible={false} />
        <View style={styles.rowContent}>
          <Text numberOfLines={1} style={styles.strong}>
            {start < 0 ? (
              item.title
            ) : (
              <>
                {item.title.slice(0, start)}
                <Text style={styles.amber}>{item.title.slice(start, end)}</Text>
                {item.title.slice(end)}
              </>
            )}
          </Text>
          <Text numberOfLines={1} style={styles.caption}>
            {describe(item)}
          </Text>
        </View>
        {onPremium && (
          <View style={styles.premiumBadge}>
            <Image
              source={require('../../home/assets/lock.png')}
              style={styles.smallLock}
              accessible={false}
            />
            <Text style={[styles.overline, styles.amber]}>PREMIUM</Text>
          </View>
        )}
      </Pressable>
      {onTrackOptions && (
        <Pressable
          style={styles.more}
          accessibilityRole="button"
          accessibilityLabel={`Options for ${item.title}`}
          onPress={onTrackOptions}
        >
          <Image
            source={require('../../home/assets/more-row.png')}
            style={styles.fieldIcon}
            accessible={false}
          />
        </Pressable>
      )}
    </View>
  );
}

function PremiumSheet({
  item,
  bottomInset,
  onClose,
}: {
  item: SearchItem;
  bottomInset: number;
  onClose: () => void;
}) {
  return (
    <Modal animationType="fade" transparent visible onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable
          accessibilityLabel="Close Premium track"
          accessibilityRole="button"
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
        <View
          accessibilityViewIsModal
          style={[styles.sheet, { paddingBottom: bottomInset + 7 }]}
        >
          <View style={styles.grabber} />
          <View style={styles.sheetArtwork}>
            <Image
              source={item.artwork}
              style={styles.sheetCover}
              accessible={false}
            />
            <View style={styles.topPlay}>
              <Image
                source={require('../assets/premium-lock.png')}
                style={styles.sheetLock}
                accessible={false}
              />
            </View>
          </View>
          <Text accessibilityRole="header" style={styles.heading}>
            Premium track
          </Text>
          <Text style={[styles.body, styles.center, styles.sheetText]}>
            {item.title} by {item.subtitle} is available to Premium members.
            Your account has Standard access.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={onClose}
            style={styles.gotIt}
          >
            <Text style={styles.strong}>Got it</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  title: {
    color: colors.text,
    fontFamily: 'Inter-Bold',
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.42,
  },
  heading: {
    color: colors.text,
    fontFamily: 'Inter-Bold',
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.22,
  },
  headline: {
    color: colors.text,
    fontFamily: 'Inter-SemiBold',
    fontSize: 17,
    lineHeight: 22,
  },
  body: {
    color: colors.text,
    fontFamily: 'Inter-Regular',
    fontSize: 15,
    lineHeight: 22,
  },
  strong: {
    color: colors.text,
    fontFamily: 'Inter-SemiBold',
    fontSize: 15,
    lineHeight: 20,
  },
  callout: {
    color: colors.text,
    fontFamily: 'Inter-Medium',
    fontSize: 14,
    lineHeight: 20,
  },
  caption: {
    color: colors.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 13,
    lineHeight: 18,
  },
  overline: {
    color: colors.textMuted,
    fontFamily: 'Inter-SemiBold',
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.88,
  },
  pageTitle: { marginHorizontal: 24, marginTop: 8, marginBottom: 8 },
  fieldRow: {
    flexDirection: 'row',
    gap: 14,
    marginHorizontal: 24,
    alignItems: 'center',
    marginTop: 8,
  },
  field: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    borderColor: '#63636b',
    borderRadius: radius.lg,
    backgroundColor: colors.card,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 10,
  },
  fieldActive: { borderWidth: 1.5, borderColor: colors.primary },
  input: { flex: 1, minHeight: 44, paddingHorizontal: 0, paddingVertical: 6 },
  fieldIcon: { width: 20, height: 20 },
  idle: { paddingTop: 28 },
  inset: { paddingHorizontal: 24 },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 8,
  },
  amber: { color: colors.primary },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
    gap: 12,
  },
  rowArt: { width: 48, height: 48, borderRadius: radius.md },
  round: { borderRadius: 24 },
  historyIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowContent: { flex: 1, gap: 3 },
  chevron: { width: 18, height: 18 },
  genres: { marginTop: 24 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 12,
    rowGap: 12,
    marginTop: 4,
  },
  genre: {
    flexBasis: '47%',
    flexGrow: 1,
    minHeight: 96,
    justifyContent: 'flex-end',
    padding: 14,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  filters: { paddingHorizontal: 24, paddingTop: 14, gap: 8 },
  chip: {
    minHeight: 36,
    borderRadius: radius.pill,
    borderColor: '#63636b',
    borderWidth: 1,
    backgroundColor: colors.card,
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  selectedChip: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  selectedLabel: { color: colors.onPrimary },
  empty: { alignItems: 'center', paddingTop: 96, paddingHorizontal: 24 },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  emptyGlyph: { width: 30, height: 30 },
  center: { textAlign: 'center' },
  emptyDescription: {
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: 8,
    maxWidth: 310,
  },
  tryGenre: { marginTop: 32, marginBottom: 12 },
  suggestions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    maxWidth: 342,
  },
  results: { gap: 16, paddingTop: 18 },
  resultGroup: { gap: 4 },
  topResult: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    borderColor: colors.cardBorder,
    borderWidth: 1,
    borderRadius: radius.xl,
    backgroundColor: colors.card,
    padding: 14,
  },
  topArt: { width: 84, height: 84, borderRadius: radius.lg },
  topPlay: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.primary,
  },
  resultAction: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  resultRow: {
    flexDirection: 'row',
    gap: 8,
    minHeight: 60,
    alignItems: 'center',
  },
  more: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    width: 44,
  },
  premiumBadge: {
    backgroundColor: colors.primaryTint,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radius.sm,
    paddingHorizontal: 7,
    paddingVertical: 4,
  },
  smallLock: { width: 12, height: 12 },
  artists: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  artist: { maxWidth: 110, minWidth: 86, alignItems: 'center', gap: 12 },
  artistArt: { width: 72, height: 72, borderRadius: 36 },
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.58)',
  },
  sheet: {
    paddingHorizontal: 24,
    paddingTop: 10,
    alignItems: 'center',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    backgroundColor: colors.card,
  },
  grabber: {
    width: 36,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#63636b',
    marginBottom: 24,
  },
  sheetArtwork: {
    width: 120,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  sheetCover: {
    width: 120,
    height: 120,
    borderRadius: radius.lg,
    position: 'absolute',
  },
  sheetLock: { width: 22, height: 22 },
  sheetText: { marginTop: 8, color: colors.textMuted },
  gotIt: {
    backgroundColor: colors.elevated,
    borderRadius: radius.lg,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
    marginTop: 28,
  },
});
