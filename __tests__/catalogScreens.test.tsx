import type { ReactElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { Text } from 'react-native';
import { CatalogProvider } from '../src/catalog/CatalogProvider';
import type { CatalogSource } from '../src/catalog/catalogTypes';
import { previewCatalogSource } from '../src/catalog/previewSource';
import { ToastProvider } from '../src/components/Toast';
import { CatalogDetailScreen } from '../src/features/catalogDetails/presentation/CatalogDetailScreen';
import { DiscoveryScreen } from '../src/features/discovery/presentation/DiscoveryScreen';
import { LocalLibraryProvider } from '../src/features/library/LocalLibrary';
import { SearchScreen } from '../src/features/search/presentation/SearchScreen';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest'),
);
jest.mock('react-native-track-player', () => ({
  useActiveTrack: () => undefined,
}));
jest.mock('../src/player/sessionLog', () => ({
  sessionLog: { add: jest.fn() },
}));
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
          <LocalLibraryProvider>{element}</LocalLibraryProvider>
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
  expect(shown).toContain('PREMIUM');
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
