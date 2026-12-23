import { FEATURES } from '../src/config';
import { deleteAccount } from '../src/data/accountDeletion';
import {
  ReadOnlyBuildError,
  changeBase44Password,
  createEntity,
  deleteEntity,
  fetchMe,
  queryEntity,
  requestBase44PasswordReset,
  signInBase44,
  signOutBase44,
  updateEntity,
  updateMe,
  uploadFile,
} from '../src/data/base44Source';
import { refreshMembership } from '../src/data/membership';
import { getSignedAudio, recordStream } from '../src/data/signedAudio';

const sent: string[] = [];
const fetchMock = jest.spyOn(globalThis, 'fetch');

beforeEach(async () => {
  FEATURES.readOnly = true;
  FEATURES.accountDeletion = true;
  fetchMock.mockImplementation(async (input, init) => {
    sent.push(`${init?.method ?? 'GET'} ${String(input).split('773f')[1]}`);
    return new Response(
      JSON.stringify({ access_token: 't', user: { id: 'm1' }, id: 'm1' }),
    );
  });
  await signInBase44('listener@example.com', 'test password');
  await refreshMembership();
  sent.length = 0;
});
afterEach(async () => {
  FEATURES.readOnly = false;
  FEATURES.accountDeletion = false;
  await signOutBase44();
});
afterAll(() => fetchMock.mockRestore());

it('is switched on in the app', () => {
  jest.isolateModules(() => {
    expect(require('../src/config').FEATURES.readOnly).toBe(true);
  });
});

it('still signs in, reads and shows billing status', async () => {
  await signInBase44('listener@example.com', 'test password');
  await fetchMe();
  await queryEntity('Track');
  await refreshMembership();
  expect(sent).toEqual([
    'POST /auth/login',
    'GET /entities/User/me',
    'GET /entities/Track',
    'POST /functions/getSubscriptionStatus',
    'GET /entities/User/me',
  ]);
});

it.each<[string, () => Promise<unknown>]>([
  ['full songs', () => getSignedAudio('t1', false)],
  ['previews', () => getSignedAudio('t1', true)],
  ['favorites', () => createEntity('Like', { track_id: 't1' })],
  ['playlist edits', () => updateEntity('Playlist', 'p1', { name: 'x' })],
  ['removals', () => deleteEntity('Playlist', 'p1')],
  ['profile changes', () => updateMe({ avatar_url: 'https://x.test/a' })],
  [
    'uploads',
    () => uploadFile({ uri: 'file://a', type: 'image/png', name: 'a' }),
  ],
  ['password changes', () => changeBase44Password('m1', 'old', 'new password')],
  ['reset emails', () => requestBase44PasswordReset('listener@example.com')],
  ['account deletion', deleteAccount],
])('sends nothing for %s', async (_, action) => {
  await expect(action()).rejects.toThrow();
  expect(sent).toEqual([]);
});

it('records no stream', async () => {
  recordStream('t1');
  await Promise.resolve();
  expect(sent).toEqual([]);
  expect(new ReadOnlyBuildError().message).toContain('testing build');
});
