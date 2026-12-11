import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Keychain from 'react-native-keychain';
import {
  fetchMe,
  onSessionExpired,
  restoreBase44Session,
  signInBase44,
  signOutBase44,
} from '../src/data/base44Source';
import { base44AuthGateway } from '../src/features/auth/base44AuthGateway';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest'),
);

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status });

const member = {
  id: 'member-1',
  email: 'listener@example.com',
  full_name: 'Grace Mitchell',
  is_premium: true,
};

describe('Base44 session', () => {
  const fetchMock = jest.spyOn(globalThis, 'fetch');

  beforeEach(async () => {
    (Keychain as unknown as { __reset: () => void }).__reset();
    await AsyncStorage.clear();
  });

  afterEach(async () => {
    await signOutBase44();
    fetchMock.mockReset();
  });

  afterAll(() => fetchMock.mockRestore());

  async function storedSession() {
    const saved = await Keychain.getGenericPassword({
      service: 'com.revivesoulmusic.base44-session',
    });
    return saved ? JSON.parse(saved.password) : null;
  }

  it('keeps the token in the Keychain, not AsyncStorage', async () => {
    fetchMock.mockResolvedValueOnce(
      json(200, { access_token: 'test-session', user: member }),
    );
    await signInBase44('listener@example.com', 'test password');

    expect(await storedSession()).toEqual({
      token: 'test-session',
      member,
    });
    expect(await AsyncStorage.getAllKeys()).toEqual([]);

    await signOutBase44();
    expect(await storedSession()).toBeNull();
  });

  it('moves a token saved by an earlier build into the Keychain', async () => {
    await AsyncStorage.setItem('rsm.base44Token.v1', 'old-build-session');
    fetchMock.mockResolvedValueOnce(json(200, member));

    const restored = await restoreBase44Session();

    expect(restored).toEqual({ user: member, offline: false });
    const [, request] = fetchMock.mock.calls[0];
    expect(request?.headers).toMatchObject({
      Authorization: 'Bearer old-build-session',
    });
    expect(await AsyncStorage.getItem('rsm.base44Token.v1')).toBeNull();
    expect((await storedSession())?.token).toBe('old-build-session');
  });

  it('opens offline with the last known member', async () => {
    fetchMock.mockResolvedValueOnce(
      json(200, { access_token: 'test-session', user: member }),
    );
    await signInBase44('listener@example.com', 'test password');

    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));
    expect(await restoreBase44Session()).toEqual({
      user: member,
      offline: true,
    });
    expect((await storedSession())?.token).toBe('test-session');
  });

  it('ends the session on a 401 and tells the app once', async () => {
    fetchMock.mockResolvedValueOnce(
      json(200, { access_token: 'test-session', user: member }),
    );
    await signInBase44('listener@example.com', 'test password');
    const expired = jest.fn();
    const stop = onSessionExpired(expired);

    fetchMock.mockResolvedValueOnce(json(401, { error: 'Unauthorized' }));
    await expect(fetchMe()).rejects.toThrow('Sign in again');

    expect(expired).toHaveBeenCalledTimes(1);
    expect(await storedSession()).toBeNull();
    stop();
  });

  it('returns to sign-in at launch when the saved token is rejected', async () => {
    await Keychain.setGenericPassword(
      'base44',
      JSON.stringify({ token: 'expired-session', member }),
      { service: 'com.revivesoulmusic.base44-session' },
    );
    fetchMock.mockResolvedValueOnce(json(401, { error: 'Unauthorized' }));

    expect(await restoreBase44Session()).toBeNull();
    expect(await storedSession()).toBeNull();
  });

  it('treats only a strict true as Premium', async () => {
    fetchMock.mockResolvedValueOnce(
      json(200, {
        access_token: 'test-session',
        user: { ...member, is_premium: 'true' },
      }),
    );
    const result = await base44AuthGateway.signIn(
      'listener@example.com',
      'test password',
    );
    expect(result).toMatchObject({
      status: 'signed-in',
      member: { premium: false, firstName: 'Grace' },
    });
  });

  it('sends the reset email without revealing whether the account exists', async () => {
    fetchMock.mockResolvedValueOnce(json(404, { error: 'User not found' }));
    expect(
      await base44AuthGateway.requestPasswordReset('nobody@example.com'),
    ).toEqual({ status: 'sent' });
    const [url, request] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(
      /\/692e5e60ebdafb5f0817773f\/auth\/reset-password-request$/,
    );
    expect(request?.body).toBe(JSON.stringify({ email: 'nobody@example.com' }));

    fetchMock.mockResolvedValueOnce(json(429, { error: 'Too many requests' }));
    expect(
      await base44AuthGateway.requestPasswordReset('listener@example.com'),
    ).toEqual({
      status: 'request-error',
      message: 'Too many requests. Wait a moment and try again.',
    });
  });
});
