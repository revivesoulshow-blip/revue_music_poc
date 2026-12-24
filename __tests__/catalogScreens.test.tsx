import type { ReactElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { Text } from 'react-native';
import { CatalogProvider, useCatalog } from '../src/catalog/CatalogProvider';
import type { CatalogSource } from '../src/catalog/catalogTypes';
import { previewCatalogSource } from '../src/catalog/previewSource';
import { ToastProvider } from '../src/components/Toast';
import { CatalogDetailScreen } from '../src/features/catalogDetails/presentation/CatalogDetailScreen';
import { DiscoveryScreen } from '../src/features/discovery/presentation/DiscoveryScreen';
import { CataloguePlaybackProvider } from '../src/features/player/CataloguePlayback';
import { PremiumSheet } from '../src/features/player/presentation/PremiumSheet';
import { AudioRefused } from '../src/data/signedAudio';
import { playCatalogue } from '../src/player/cataloguePlayback';
import { LocalLibraryProvider } from '../src/features/library/LocalLibrary';
import { SearchScreen } from '../src/features/search/presentation/SearchScreen';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest'),
);
jest.mock('../src/player/cataloguePlayback', () => ({
  ...jest.requireActual('../src/player/cataloguePlayback'),
  playCatalogue: jest.fn(async () => true),
}));
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../src/features/library/libraryPlayback', () => ({
  playLibrarySongs: jest.fn(),
}));

const cover = { uri: 'https://cdn.example.com/cover.jpg' };

// A live-like source: answers come from the network, one may fail first.
function liveSource(overrides: Partial<CatalogSource> = {}): CatalogSource {
  return {
    ...previewCatalogSource,
    kind: 'live',
    album: async route =>
      route.id === 'al-1'
        ? {
            id: 'al-1',
            title: 'Morning Psalms',
            subtitle: 'Asa',
            artistId: 'ar-1',
            artwork: cover,
            tracks: [
              { id: 't1', title: 'Rise', duration: '3:10' },
              { id: 't2', title: 'Rise', duration: '2:00', premium: true },
            ],
          }
        : undefined,
    ...overrides,
  };
}

const saveControl = (node: { props: { accessibilityLabel?: unknown } }) =>
  /save(d)? album/i.test(String(node.props.accessibilityLabel ?? ''));

const texts = (view: ReactTestRenderer) =>
  view.root
    .findAllByType(Text)
    .map(node => [node.props.children].flat().join(''));

const mounted: ReactTestRenderer[] = [];
afterEach(() => act(() => mounted.splice(0).forEach(view => view.unmount())));

async function render(source: CatalogSource, element: ReactElement) {
  let view!: ReactTestRenderer;
  await act(async () => {
    view = create(
      <ToastProvider>
        <CatalogProvider source={source}>
          <LocalLibraryProvider>
            <CataloguePlaybackProvider>{element}</CataloguePlaybackProvider>
          </LocalLibraryProvider>
        </CatalogProvider>
      </ToastProvider>,
    );
  });
  mounted.push(view);
  return view;
}

const detail = (id: string, title: string) => (
  <CatalogDetailScreen
    route={{ kind: 'album', title, id }}
    topInset={0}
    bottomInset={0}
    premium={false}
    onBack={() => {}}
    onOpen={() => {}}
  />
);

it('opens a live album by id without the deferred Save control', async () => {
  const view = await render(liveSource(), detail('al-1', 'Morning Psalms'));
  const shown = texts(view);
  expect(shown).toContain('Morning Psalms');
  expect(shown).toContain('Album · 2 songs');
  expect(shown).toContain('CROWN');
  expect(view.root.findAll(saveControl)).toHaveLength(0);
});

it('keeps the Save control in the design preview', async () => {
  const view = await render(
    previewCatalogSource,
    detail('', 'Kingdom After Dark'),
  );
  expect(view.root.findAll(saveControl).length).toBeGreaterThan(0);
});

it('explains a missing album', async () => {
  const view = await render(liveSource(), detail('gone', 'Lost Album'));
  expect(texts(view)).toContain('Album not found');
});

it('offers a retry when a genre fails to load', async () => {
  const genre = jest
    .fn()
    .mockRejectedValueOnce(new Error('offline'))
    .mockImplementation(previewCatalogSource.genre);
  const view = await render(
    liveSource({ genre }),
    <DiscoveryScreen
      route={{ kind: 'genre', title: 'Gospel / Worship', id: 'g1' }}
      topInset={0}
      bottomInset={0}
      onBack={() => {}}
      onOpen={() => {}}
    />,
  );
  expect(texts(view)).toContain('Couldn’t load this page');
  await act(async () => {
    view.root
      .find(
        node =>
          node.props.accessibilityRole === 'button' &&
          node.findAllByType(Text).some(t => t.props.children === 'Try again'),
      )
      .props.onPress();
  });
  expect(genre).toHaveBeenLastCalledWith({
    title: 'Gospel / Worship',
    id: 'g1',
  });
  expect(texts(view)).toContain('New in Gospel / Worship');
});

it('starts live Search without the example recent searches', async () => {
  const view = await render(
    liveSource(),
    <SearchScreen
      premium={false}
      bottomInset={0}
      keyboardVisible={false}
      foreground
      onOpen={() => {}}
      onBack={() => {}}
      onBrowseGenres={() => {}}
      onOpenGenre={() => {}}
    />,
  );
  expect(texts(view)).not.toContain('Recent searches');
  expect(texts(view)).toContain('Browse by Genre');
});

async function press(view: ReactTestRenderer, label: string) {
  await act(async () => {
    view.root
      .findAll(
        node =>
          node.props.accessibilityLabel === label &&
          typeof node.props.onPress === 'function',
      )[0]
      .props.onPress();
  });
}

it('plays a live album from the tapped track', async () => {
  const view = await render(liveSource(), detail('al-1', 'Morning Psalms'));
  await press(view, 'Play Rise');
  expect(playCatalogue).toHaveBeenCalledWith(
    [
      expect.objectContaining({
        id: 't1',
        artist: 'Asa',
        album: 'Morning Psalms',
        artworkUrl: cover.uri,
      }),
      expect.objectContaining({ id: 't2', premium: true }),
    ],
    { start: 0, shuffle: undefined },
  );
});

it('shows the Premium sheet when the server refuses a track', async () => {
  jest.mocked(playCatalogue).mockRejectedValueOnce(new AudioRefused('premium'));
  const view = await render(liveSource(), detail('al-1', 'Morning Psalms'));
  await press(view, 'Play Rise');
  expect(view.root.findByType(PremiumSheet).props.item.title).toBe('Rise');
});

it('does not play the design preview', async () => {
  jest.mocked(playCatalogue).mockClear();
  const view = await render(
    previewCatalogSource,
    detail('', 'Kingdom After Dark'),
  );
  await press(view, 'Play');
  expect(playCatalogue).not.toHaveBeenCalled();
});

// --- Playlists --------------------------------------------------------------

const song = (id: string, premium = false) => ({
  id,
  title: `Song ${id}`,
  subtitle: 'Asa',
  artwork: cover,
  premium,
});
const mix = {
  id: 'pl-1',
  title: 'Sunday Gospel',
  subtitle: 'Playlist · 3 tracks',
  artwork: cover,
};
const playlistPage = (
  <CatalogDetailScreen
    route={{ kind: 'playlist', title: mix.title, id: mix.id }}
    topInset={0}
    bottomInset={0}
    premium={false}
    onBack={() => {}}
    onOpen={() => {}}
  />
);

it('opens a public playlist and plays from the tapped song', async () => {
  jest.mocked(playCatalogue).mockClear();
  const view = await render(
    liveSource({
      playlist: async () => ({
        ...mix,
        description: 'For the morning.',
        tracks: [song('a'), song('b', true)],
        missing: 1,
      }),
    }),
    playlistPage,
  );
  const shown = texts(view);
  expect(shown).toContain('For the morning.');
  expect(shown).toContain('Playlist · 2 songs');
  expect(shown).toContain('CROWN');
  expect(shown).toContain('1 song no longer available.');
  await press(view, 'Play Song b by Asa');
  expect(playCatalogue).toHaveBeenCalledWith(
    [
      expect.objectContaining({ id: 'a' }),
      expect.objectContaining({ id: 'b', premium: true }),
    ],
    { start: 1, shuffle: undefined },
  );
});

it('shows a long playlist in parts but plays all of it', async () => {
  jest.mocked(playCatalogue).mockClear();
  const tracks = Array.from({ length: 60 }, (_, n) => song(`${n}`));
  const view = await render(
    liveSource({ playlist: async () => ({ ...mix, tracks, missing: 0 }) }),
    playlistPage,
  );
  expect(texts(view)).not.toContain('Song 55');
  await press(view, 'Play');
  expect(jest.mocked(playCatalogue).mock.calls[0][0]).toHaveLength(60);
  await act(async () => {
    view.root
      .findAll(
        node =>
          typeof node.props.onPress === 'function' &&
          node
            .findAllByType(Text)
            .some(
              t => [t.props.children].flat().join('') === 'Show all 60 songs',
            ),
      )
      .pop()!
      .props.onPress();
  });
  expect(texts(view)).toContain('Song 55');
});

it('explains a playlist that is gone or private', async () => {
  const view = await render(
    liveSource({ playlist: async () => undefined }),
    playlistPage,
  );
  expect(texts(view)).toContain('Playlist not found');
});

it('lists featured playlists first and opens one', async () => {
  const onOpen = jest.fn();
  const view = await render(
    liveSource({
      playlists: async () => ({
        filters: ['Featured', 'All'],
        items: [
          { ...mix, tags: ['Featured'] },
          { ...mix, id: 'pl-2', title: 'Community Mix' },
        ],
      }),
    }),
    <DiscoveryScreen
      route={{ kind: 'playlists' }}
      topInset={0}
      bottomInset={0}
      onBack={() => {}}
      onOpen={onOpen}
    />,
  );
  expect(texts(view)).toContain('Sunday Gospel');
  expect(texts(view)).not.toContain('Community Mix');
  await press(view, 'Open playlist Sunday Gospel');
  expect(onOpen).toHaveBeenCalledWith({
    kind: 'playlist',
    title: 'Sunday Gospel',
    id: 'pl-1',
  });
});

it('opens a playlist found in Search', async () => {
  const onOpen = jest.fn();
  const view = await render(
    liveSource({
      searchIndex: async () => ({
        records: [{ ...mix, kind: 'Playlists' }],
        genres: [],
        suggestedGenres: [],
        genreMatches: () => false,
      }),
    }),
    <SearchScreen
      premium={false}
      bottomInset={0}
      keyboardVisible={false}
      foreground
      onOpen={onOpen}
      onBack={() => {}}
      onBrowseGenres={() => {}}
      onOpenGenre={() => {}}
    />,
  );
  await act(async () => {
    view.root
      .findAll(node => typeof node.props.onChangeText === 'function')[0]
      .props.onChangeText('sunday');
  });
  await press(view, 'Open Sunday Gospel');
  expect(onOpen).toHaveBeenCalledWith({
    kind: 'playlist',
    title: 'Sunday Gospel',
    id: 'pl-1',
  });
});

it('keeps what is shown while refreshing, and when that fails', async () => {
  const releases = async (title: string) => ({
    ...(await previewCatalogSource.home()),
    releases: [{ title, subtitle: 'ASA', artwork: cover }],
  });
  const home = jest
    .fn()
    .mockImplementationOnce(() => releases('Old release'))
    .mockRejectedValueOnce(new Error('offline'))
    .mockImplementationOnce(() => releases('New release'));
  let refresh = () => {};
  const Home = () => {
    const load = useCatalog('home', source => source.home());
    refresh = load.retry;
    return <Text>{load.data?.releases[0].title ?? load.status}</Text>;
  };
  const view = await render(liveSource({ home }), <Home />);
  expect(texts(view)).toContain('Old release');
  await act(async () => refresh());
  expect(texts(view)).toContain('Old release');
  await act(async () => refresh());
  expect(texts(view)).toContain('New release');
});
