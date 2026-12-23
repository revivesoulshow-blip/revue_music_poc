import { Linking, Platform, Share, Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { CatalogProvider } from '../src/catalog/CatalogProvider';
import type { CatalogSource } from '../src/catalog/catalogTypes';
import { previewCatalogSource } from '../src/catalog/previewSource';
import { Toast, ToastProvider } from '../src/components/Toast';
import { SignInScreen } from '../src/features/auth/presentation/SignInScreen';
import { CatalogDetailScreen } from '../src/features/catalogDetails/presentation/CatalogDetailScreen';
import { LocalLibraryProvider } from '../src/features/library/LocalLibrary';
import { CataloguePlaybackProvider } from '../src/features/player/CataloguePlayback';
import { ProfileScreen } from '../src/features/profile/presentation/ProfileScreen';
import { shareUrl, useLinks } from '../src/links';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest'),
);
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../src/player/sessionLog', () => ({
  sessionLog: { add: jest.fn(), hydrate: async () => {} },
}));

const SITE = 'https://revivesoulmusic.com';
const share = jest.spyOn(Share, 'share');
const openURL = jest.spyOn(Linking, 'openURL');
const platform = Platform.OS;
let view: ReactTestRenderer;
let links: ReturnType<typeof useLinks>;

beforeEach(() => {
  share.mockReset().mockResolvedValue({
    action: 'sharedAction',
    activityType: undefined,
  });
  openURL.mockReset().mockResolvedValue(undefined);
});
afterEach(() => {
  act(() => view?.unmount());
  Platform.OS = platform;
});

const words = () =>
  view.root
    .findAllByType(Text)
    .map(node => [node.props.children].flat().join(''))
    .join('\n');

const mount = (children: React.ReactNode) =>
  act(async () => {
    view = create(
      <ToastProvider>
        <CatalogProvider source={source}>
          <LocalLibraryProvider>
            <CataloguePlaybackProvider>{children}</CataloguePlaybackProvider>
          </LocalLibraryProvider>
        </CatalogProvider>
        <Toast bottom={0} />
      </ToastProvider>,
    );
  });

const source: CatalogSource = {
  ...previewCatalogSource,
  kind: 'live',
  playlist: async ({ id }) => ({
    id,
    title: 'Sunday',
    subtitle: 'Playlist · 0 tracks',
    artwork: { uri: 'https://cdn.test/p.jpg' },
    tracks: [],
    isPrivate: id === 'secret',
  }),
};

function Probe() {
  links = useLinks();
  return null;
}

// The outermost pressable whose label or text is exactly this.
const press = (label: string) =>
  act(async () =>
    view.root
      .findAll(
        node =>
          typeof node.props.onPress === 'function' &&
          (node.props.label === label ||
            node.props.accessibilityLabel === label ||
            node.findAll(child => child.props.children === label).length > 0),
      )
      .slice(-1)[0]
      .props.onPress(),
  );

it('uses RSM’s approved address for each kind', () => {
  expect(shareUrl('track', 't 1')).toBe(
    `${SITE}/functions/shareTrack?id=t%201`,
  );
  expect(shareUrl('album', 'a')).toBe(`${SITE}/Album?id=a`);
  expect(shareUrl('artist', 'b')).toBe(`${SITE}/Artist?id=b`);
  expect(shareUrl('playlist', 'c')).toBe(`${SITE}/Playlist?id=c`);
});

it('puts the link in the message on Android', async () => {
  Platform.OS = 'android';
  await mount(<Probe />);
  await act(() =>
    links.share({ kind: 'album', id: 'a', title: 'Psalms', by: 'Asa' }),
  );
  expect(share).toHaveBeenCalledWith({
    message: `Psalms by Asa\n${SITE}/Album?id=a`,
  });
});

it('shares nothing without a record id, and says when sharing fails', async () => {
  await mount(<Probe />);
  await act(() => links.share({ kind: 'track', title: 'Preview' }));
  expect(share).not.toHaveBeenCalled();
  expect(words()).toContain('This can’t be shared.');
  share.mockRejectedValue(new Error('no'));
  await act(() => links.shareApp());
  expect(words()).toContain('couldn’t open sharing');
});

it.each([
  ['open', true],
  ['secret', false],
])('shares a playlist only when it is public (%s)', async (id, shared) => {
  await mount(
    <CatalogDetailScreen
      route={{ kind: 'playlist', title: 'Sunday', id }}
      topInset={0}
      bottomInset={0}
      premium={false}
      onBack={() => {}}
      onOpen={() => {}}
    />,
  );
  const button = view.root.findAll(
    node => typeof node.props.onShare === 'function',
  )[0];
  await act(async () => button.props.onShare());
  if (shared)
    expect(share).toHaveBeenCalledWith({
      message: 'Sunday',
      url: `${SITE}/Playlist?id=open`,
    });
  else {
    expect(share).not.toHaveBeenCalled();
    expect(words()).toContain('This playlist is private');
  }
});

it('opens the live pages from Profile', async () => {
  await mount(
    <ProfileScreen
      member={{ email: 'a@example.com' } as never}
      membership="standard"
      page="overview"
      onNavigate={() => {}}
      {...({} as any)}
    />,
  );
  for (const [label, path] of [
    ['Help & support', 'Support'],
    ['Terms of Service', 'TermsOfService'],
    ['Privacy Policy', 'PrivacyPolicy'],
    ['Account Deletion', 'AccountDeletion'],
    // Deleting in the app is switched off, so this explains how to ask.
    ['Delete account', 'AccountDeletion'],
  ]) {
    await press(label);
    expect(openURL).toHaveBeenLastCalledWith(`${SITE}/${path}`);
  }
  await press('Share Revive Soul Music');
  expect(share).toHaveBeenCalledWith({
    message: 'Revive Soul Music',
    url: SITE,
  });
});

it('opens the legal pages from sign-in', async () => {
  await mount(<SignInScreen {...({ email: '', password: '' } as any)} />);
  await press('Terms of Service');
  expect(openURL).toHaveBeenLastCalledWith(`${SITE}/TermsOfService`);
  await press('Privacy Policy');
  expect(openURL).toHaveBeenLastCalledWith(`${SITE}/PrivacyPolicy`);
});
