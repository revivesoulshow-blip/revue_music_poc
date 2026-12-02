import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  changeBase44Password,
  signInBase44,
  signOutBase44,
} from '../src/data/base44Source';
import {
  memberInitials,
  passwordIssue,
} from '../src/features/profile/profileModel';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest'),
);

describe('profile account actions', () => {
  const originalFetch = globalThis.fetch;
  const mockFetch = jest.fn();

  beforeEach(() => {
    globalThis.fetch = mockFetch;
  });

  afterEach(async () => {
    await signOutBase44();
    globalThis.fetch = originalFetch;
    mockFetch.mockReset();
  });

  it('uses the existing member session to submit a password change', async () => {
    mockFetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          user: { id: 'member-1' },
          access_token: 'test-session',
        }),
      })
      .mockResolvedValueOnce({ ok: true, status: 200 });
    await signInBase44('listener@example.com', 'old-test-password');
    await changeBase44Password(
      'member-1',
      'old-test-password',
      'new-test-password',
    );

    const [url, request] = mockFetch.mock.calls[1];
    expect(url).toMatch(/\/auth\/change-password$/);
    expect(request).toMatchObject({
      method: 'POST',
      headers: { Authorization: 'Bearer test-session' },
      body: JSON.stringify({
        user_id: 'member-1',
        current_password: 'old-test-password',
        new_password: 'new-test-password',
      }),
    });

    await signOutBase44();
    expect(await AsyncStorage.getItem('rsm.base44Token.v1')).toBeNull();
    await expect(
      changeBase44Password(
        'member-1',
        'old-test-password',
        'new-test-password',
      ),
    ).rejects.toThrow('Sign in again');
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it('validates a password change and derives initials from the member’s name', () => {
    expect(memberInitials({ fullName: 'Grace Jane Mitchell' })).toBe('GM');
    expect(passwordIssue('current', 'short', 'short')).toContain(
      '8 characters',
    );
    expect(passwordIssue('current', 'longenough', 'different')).toContain(
      'match',
    );
    expect(
      passwordIssue('current', 'longenough', 'longenough'),
    ).toBeUndefined();
  });
});
