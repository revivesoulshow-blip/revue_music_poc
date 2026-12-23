import { ScrollView, Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { ToastProvider, Toast } from '../src/components/Toast';
import { signInBase44, signOutBase44 } from '../src/data/base44Source';
import { refreshMembership } from '../src/data/membership';
import { toMember } from '../src/features/auth/base44AuthGateway';
import { memberSince } from '../src/features/profile/profileModel';
import { ProfileScreen } from '../src/features/profile/presentation/ProfileScreen';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest'),
);
jest.mock('../src/features/library/LibraryContext', () => ({
  useLibrary: () => ({
    data: { playlists: [], songs: [], albums: [], artists: [], played: [] },
  }),
}));
jest.mock('../src/features/profile/useAutoplayPreference', () => ({
  useAutoplayPreference: () => ({ value: true, set: jest.fn() }),
}));

const user = {
  id: 'm1',
  email: 'listener@example.com',
  full_name: 'Test Listener',
  is_premium: true,
  created_date: '2025-06-15T12:00:00',
};
let status: object;
let statusCode: number;
let called: string[];
const fetchMock = jest.spyOn(globalThis, 'fetch');

beforeEach(async () => {
  status = {
    resolution: 'linked',
    status: 'active',
    message: 'Renews soon.',
    entitlement: { full_track_playback: true },
  };
  statusCode = 200;
  called = [];
  fetchMock.mockImplementation(async input => {
    const url = String(input);
    if (url.endsWith('/auth/login'))
      return new Response(JSON.stringify({ access_token: 't', user }));
    called.push(url.split('/').pop()!);
    return new Response(JSON.stringify(status), { status: statusCode });
  });
  await signInBase44(user.email, 'test password');
});
afterEach(signOutBase44);
afterAll(() => fetchMock.mockRestore());

describe('the billing message', () => {
  it.each([
    ['verified billing', { resolution: 'linked', currentPeriodEnd: '2027' }],
    ['no billing', { resolution: 'none', status: 'unknown', message: 'None.' }],
  ])('is left out for %s', async (_, answer) => {
    status = answer;
    expect(await refreshMembership()).toBeUndefined();
  });

  it.each([
    [{ resolution: 'manual' }, true],
    [{ resolution: 'unverifiable' }, true],
    [{ resolution: 'recovered', billingUnverified: true }, true],
    [{ resolution: 'provider_managed', providerManaged: true }, false],
  ])('is shown word for word for %j', async (answer, contactSupport) => {
    status = { ...answer, message: 'RSM’s own words.' };
    expect(await refreshMembership()).toEqual({
      message: 'RSM’s own words.',
      contactSupport,
    });
  });
});

it('reads the join date from the member record and ignores unusable ones', () => {
  expect(memberSince(toMember(user))).toContain('2025');
  expect(
    memberSince(toMember({ ...user, created_date: undefined })),
  ).toBeUndefined();
  expect(memberSince({ joined: 'not a date' })).toBeUndefined();
});

describe('the membership page', () => {
  let app: ReactTestRenderer;
  afterEach(() => act(() => app.unmount()));

  const render = (props: Partial<Parameters<typeof ProfileScreen>[0]>) =>
    act(async () => {
      app = create(
        <ToastProvider>
          <ProfileScreen
            member={toMember(user)}
            membership="premium"
            page="membership"
            top={0}
            bottom={0}
            onNavigate={jest.fn()}
            onBack={jest.fn()}
            onSignOut={jest.fn()}
            {...props}
          />
          <Toast bottom={0} />
        </ToastProvider>,
      );
    });
  const words = () =>
    app.root
      .findAllByType(Text)
      .map(node => [node.props.children].flat().join(''))
      .join('\n');
  const pull = () =>
    act(async () =>
      app.root.findByType(ScrollView).props.refreshControl.props.onRefresh(),
    );

  it('shows status and join date, and re-reads the member when opened', async () => {
    const onRefreshMember = jest.fn().mockResolvedValue(undefined);
    await render({ onRefreshMember });
    expect(onRefreshMember).toHaveBeenCalledTimes(1);
    expect(called).toEqual(['getSubscriptionStatus']);
    expect(words()).toContain('2025');
    expect(words()).toContain('● Active');
    expect(words()).not.toContain('Renews soon.');
  });

  it('keeps Premium from the member record when billing is unconfirmed', async () => {
    status = {
      plan: 'free',
      isPremium: false,
      resolution: 'manual',
      message: 'We are checking.',
    };
    await render({ onRefreshMember: async () => {} });
    expect(words()).toContain('● Active');
    expect(words()).toContain('We are checking.');
    expect(words()).toContain('contact Revive Soul Music support');
  });

  it('says so when pulling to refresh fails, and keeps the status', async () => {
    await render({ onRefreshMember: async () => {} });
    statusCode = 500;
    await pull();
    expect(words()).toContain('Could not refresh your membership');
    expect(words()).toContain('● Active');
  });

  it('asks the server nothing in the design previews', async () => {
    await render({});
    expect(called).toEqual([]);
    expect(
      app.root.findByType(ScrollView).props.refreshControl,
    ).toBeUndefined();
  });
});
