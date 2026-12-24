import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Keychain from 'react-native-keychain';
import {
  currentMemberEmail,
  fetchMe,
  onSessionExpired,
  restoreBase44Session,
  signInBase44,
  signOutBase44,
} from '../src/data/base44Source';
import { currentAccess } from '../src/data/membership';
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
// The membership is never saved with the profile.
const savedMember = {
  id: member.id,
  email: member.email,
  full_name: member.full_name,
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
      member: savedMember,
      marked: true,
    });
    expect(await AsyncStorage.getAllKeys()).toEqual(['rsm.installed.v1']);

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
      user: savedMember,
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

  const signIn = async (token: string, user: object = member) => {
    fetchMock.mockResolvedValueOnce(json(200, { access_token: token, user }));
    await signInBase44('listener@example.com', 'test password');
  };
  // A request that is answered when the test says so.
  const holdAnswer = () => {
    let answer = (_: Response) => {};
    fetchMock.mockImplementationOnce(
      () => new Promise<Response>(done => (answer = done)),
    );
    return (response: Response) => answer(response);
  };

  it('ignores a 401 meant for an earlier session', async () => {
    await signIn('session-a');
    const answer = holdAnswer();
    const late = fetchMe();
    await signOutBase44();
    await signIn('session-b');
    const expired = jest.fn();
    const stop = onSessionExpired(expired);

    answer(json(401, {}));
    await expect(late).rejects.toThrow();
    expect(expired).not.toHaveBeenCalled();
    expect((await storedSession())?.token).toBe('session-b');
    stop();
  });

  it('never saves an earlier member’s profile with the next session', async () => {
    await signIn('session-a');
    const answer = holdAnswer();
    const late = fetchMe();
    await signOutBase44();
    await signIn('session-b', { id: 'member-2', email: 'b@example.com' });

    answer(json(200, member));
    await late;
    expect(currentMemberEmail()).toBe('b@example.com');
    expect((await storedSession())?.member.id).toBe('member-2');
  });

  it('gives up on a connection that never answers', async () => {
    await signIn('test-session');
    jest.useFakeTimers();
    try {
      fetchMock.mockImplementationOnce(
        (_, init) =>
          new Promise((_done, fail) =>
            init?.signal?.addEventListener('abort', () =>
              fail(new Error('Aborted')),
            ),
          ),
      );
      const answer = fetchMe();
      jest.advanceTimersByTime(20_000);
      await expect(answer).rejects.toThrow('Could not reach');
    } finally {
      jest.useRealTimers();
    }
  });

  it('does not open the old session after the app was reinstalled', async () => {
    await signIn('test-session');
    // iOS deletes the app's files but not its Keychain entries.
    await AsyncStorage.clear();
    expect(await restoreBase44Session()).toBeNull();
    expect(await storedSession()).toBeNull();
  });

  it('keeps members of earlier builds signed in, and marks the phone', async () => {
    await Keychain.setGenericPassword(
      'base44',
      JSON.stringify({ token: 'build-11-session', member: savedMember }),
      { service: 'com.revivesoulmusic.base44-session' },
    );
    fetchMock.mockResolvedValueOnce(json(200, member));
    expect((await restoreBase44Session())?.user).toEqual(member);
    expect((await storedSession())?.marked).toBe(true);
    expect(await AsyncStorage.getItem('rsm.installed.v1')).toBe('true');
  });

  it('wipes the token when the phone cannot delete the entry', async () => {
    await signIn('test-session');
    jest
      .mocked(Keychain.resetGenericPassword)
      .mockRejectedValueOnce(new Error('Keychain'));
    await signOutBase44();
    expect(await storedSession()).toEqual({});
    expect(await restoreBase44Session()).toBeNull();
  });

  it('stays signed in and says so when the token cannot be removed', async () => {
    await signIn('test-session');
    jest
      .mocked(Keychain.resetGenericPassword)
      .mockRejectedValueOnce(new Error('Keychain'));
    jest
      .mocked(Keychain.setGenericPassword)
      .mockRejectedValueOnce(new Error('Keychain'));
    await expect(signOutBase44()).rejects.toThrow('Keychain');
    expect(currentMemberEmail()).toBe(member.email);
    await signOutBase44();
    expect(await storedSession()).toBeNull();
  });

  it('signs in even when the token cannot be saved', async () => {
    jest
      .mocked(Keychain.setGenericPassword)
      .mockRejectedValueOnce(new Error('Keystore'));
    await signIn('test-session');
    expect(currentMemberEmail()).toBe(member.email);
    expect(await storedSession()).toBeNull();
  });

  it('treats only a strict true on the member record as Crown', async () => {
    fetchMock.mockImplementation(async url =>
      String(url).endsWith('/getSubscriptionStatus')
        ? json(200, {})
        : String(url).endsWith('/login')
        ? json(200, { access_token: 'test-session', user: member })
        : json(200, { ...member, is_premium: 'true' }),
    );
    const result = await base44AuthGateway.signIn(
      'listener@example.com',
      'test password',
    );
    expect(result).toMatchObject({
      status: 'signed-in',
      member: { firstName: 'Grace' },
    });
    expect(currentAccess()).toBe('free');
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
