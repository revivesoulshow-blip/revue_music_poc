import * as Player from 'react-native-track-player';
import * as Keychain from 'react-native-keychain';
import {
  onSessionExpired,
  signInBase44,
  signOutBase44,
} from '../src/data/base44Source';
import {
  currentAccess,
  onAccessChanged,
  refreshMembership,
} from '../src/data/membership';
import { getSignedAudio } from '../src/data/signedAudio';
import { base44AuthGateway } from '../src/features/auth/base44AuthGateway';
import {
  onPlaying,
  onTrackSkipped,
  playCatalogue,
  resume,
} from '../src/player/cataloguePlayback';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest'),
);
jest.mock('../src/player/sessionLog', () => ({
  sessionLog: { add: jest.fn(), hydrate: async () => {} },
}));

const fake = Player as unknown as {
  __reset: () => void;
  __player: () => {
    queue: Player.Track[];
    repeat: Player.RepeatMode;
    playWhenReady: boolean;
    progress: { position: number; duration: number; buffered: number };
    loaded: string[];
  };
};
const fetchMock = jest.spyOn(globalThis, 'fetch');
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status });
const crown = (extra: object = {}) => ({
  entitlement: {
    tier: 'crown',
    source: 'developer-designation',
    full_track_playback: true,
    designation_readable: true,
    crown_expires_at: null,
    crown_reason: 'test',
    ...extra,
  },
});
const free = { entitlement: { tier: 'standard', full_track_playback: false } };
const START = Date.UTC(2026, 11, 23, 12);
const HOUR = 60 * 60_000;

let recordSaysPremium: boolean;
let status: () => Response | Promise<Response>;
let audio: (body: Record<string, unknown>) => Response;
let statusCalls: number;
let audioCalls: Record<string, unknown>[];

const fullSong = () =>
  json(200, { url: 'https://audio.test/full', is_signed: true });
const refuse = () => json(403, { error: 'No', premium_required: true });
const settle = () => jest.advanceTimersByTimeAsync(0);
let song = 0;
const premiumTrack = () => ({
  id: `song-${++song}`,
  title: 'Gold',
  artist: 'ASA',
  premium: true,
});

beforeEach(async () => {
  jest.useFakeTimers({ now: START });
  fake.__reset();
  (Keychain as unknown as { __reset: () => void }).__reset();
  recordSaysPremium = false;
  status = () => json(200, crown());
  audio = fullSong;
  statusCalls = 0;
  audioCalls = [];
  fetchMock.mockImplementation(async (input, init) => {
    const url = String(input);
    const user = { id: 'm1', is_premium: recordSaysPremium };
    if (url.endsWith('/auth/login'))
      return json(200, { access_token: 't', user });
    if (url.endsWith('/User/me')) return json(200, user);
    if (url.endsWith('/getSubscriptionStatus')) {
      statusCalls += 1;
      return status();
    }
    if (url.endsWith('/getSignedAudioUrl')) {
      const body = JSON.parse(String(init?.body));
      audioCalls.push(body);
      return audio(body);
    }
    return json(200, {});
  });
  await signInBase44('listener@example.com', 'test password');
});
afterEach(async () => {
  await signOutBase44();
  jest.useRealTimers();
});
afterAll(() => fetchMock.mockRestore());

describe('who has Crown', () => {
  it('trusts the entitlement over the member record, both ways', async () => {
    await refreshMembership();
    expect(currentAccess()).toBe('crown');

    recordSaysPremium = true;
    status = () => json(200, { isPremium: true, ...free });
    await refreshMembership();
    expect(currentAccess()).toBe('free');
  });

  it.each([true, false])(
    'uses the member record (%s) only while the entitlement is missing',
    async premium => {
      recordSaysPremium = premium;
      status = () => json(200, { plan: 'premium', isPremium: true });
      await refreshMembership();
      expect(currentAccess()).toBe(premium ? 'crown' : 'free');
    },
  );

  it.each([
    ['a text value', { full_track_playback: 'true' }],
    ['a missing value', { full_track_playback: undefined }],
    ['an unreadable end date', { crown_expires_at: 'soon' }],
    [
      'an unreadable designation',
      { full_track_playback: false, designation_readable: false },
    ],
  ])('does not guess from %s', async (_, extra) => {
    recordSaysPremium = true;
    status = () => json(200, crown(extra));
    await refreshMembership();
    expect(currentAccess()).toBe('unknown');
  });

  it.each([
    ['a server error', () => json(500, { error: 'down' })],
    ['no connection', () => Promise.reject(new TypeError('offline'))],
  ])('drops Crown after %s', async (_, answer) => {
    recordSaysPremium = true;
    await refreshMembership();
    status = answer;
    await expect(refreshMembership()).rejects.toThrow();
    expect(currentAccess()).toBe('unknown');
  });

  it('ends the session on a 401', async () => {
    await refreshMembership();
    const expired = jest.fn();
    const stop = onSessionExpired(expired);
    status = () => json(401, {});
    await expect(refreshMembership()).rejects.toThrow();
    expect(expired).toHaveBeenCalledTimes(1);
    expect(currentAccess()).toBe('unknown');
    stop();
  });

  it('never gives one member the answer of another', async () => {
    let release = () => {};
    status = () =>
      new Promise(done => (release = () => done(json(200, crown()))));
    const late = refreshMembership();
    await settle();
    await signInBase44('other@example.com', 'test password');
    status = () => json(200, free);
    await refreshMembership();
    release();
    await late;
    expect(currentAccess()).toBe('free');
  });

  it('shares one request between simultaneous checks', async () => {
    await Promise.all([refreshMembership(), refreshMembership()]);
    expect(statusCalls).toBe(1);
  });
});

describe('temporary Crown', () => {
  it.each(['2026-12-23T13:00:00Z', '2026-12-23T13:00:00.000000'])(
    'ends at %s and is checked again',
    async crown_expires_at => {
      status = () => json(200, crown({ crown_expires_at }));
      await refreshMembership();
      expect(currentAccess()).toBe('crown');

      status = () => json(200, free);
      const changed = jest.fn();
      const stop = onAccessChanged(changed);
      await jest.advanceTimersByTimeAsync(HOUR);
      expect(changed).toHaveBeenCalled();
      expect(currentAccess()).toBe('free');
      stop();
    },
  );

  it('does not loop when the server repeats an end date in the past', async () => {
    status = () =>
      json(200, crown({ crown_expires_at: '2026-12-23T13:00:00Z' }));
    await refreshMembership();
    await jest.advanceTimersByTimeAsync(3 * HOUR);
    expect(statusCalls).toBe(2);
    expect(currentAccess()).toBe('unknown');
  });

  it('survives an end date months away', async () => {
    status = () =>
      json(200, crown({ crown_expires_at: '2027-06-01T00:00:00Z' }));
    await refreshMembership();
    await jest.advanceTimersByTimeAsync(48 * HOUR);
    expect(currentAccess()).toBe('crown');
    expect(statusCalls).toBe(1);
  });

  it('is not restored when the app reopens offline', async () => {
    recordSaysPremium = true;
    await base44AuthGateway.signIn('listener@example.com', 'test password');
    const saved = await Keychain.getGenericPassword({
      service: 'com.revivesoulmusic.base44-session',
    });
    expect(saved && saved.password).not.toMatch(/premium|crown/i);

    fetchMock.mockRejectedValue(new TypeError('offline'));
    const member = await base44AuthGateway.restoreSession();
    expect(member?.id).toBe('m1');
    expect(currentAccess()).toBe('unknown');
  });
});

it('signs in without waiting long for a slow membership answer', async () => {
  let release = () => {};
  status = () =>
    new Promise(done => (release = () => done(json(200, crown()))));
  const signIn = base44AuthGateway.signIn('listener@example.com', 'pass word');
  await jest.advanceTimersByTimeAsync(1_500);
  expect((await signIn).status).toBe('signed-in');
  expect(currentAccess()).toBe('unknown');
  release();
  await settle();
  expect(currentAccess()).toBe('crown');
});

describe('asking for audio', () => {
  it('asks for the full song with a developer’s Crown', async () => {
    await refreshMembership();
    await getSignedAudio('gold', true);
    expect(audioCalls).toEqual([{ track_id: 'gold' }]);
  });

  it('asks for a preview only when the member is known to be Free', async () => {
    status = () => json(200, free);
    await refreshMembership();
    await getSignedAudio('gold', true);
    await getSignedAudio('open', false);
    expect(audioCalls).toEqual([
      { track_id: 'gold', want_preview: true },
      { track_id: 'open' },
    ]);
  });

  it('lets the server choose while unknown, and checks again', async () => {
    await getSignedAudio('gold', true);
    expect(audioCalls).toEqual([{ track_id: 'gold' }]);
    await settle();
    expect(currentAccess()).toBe('crown');
  });

  it.each([
    ['premium_required', { premium_required: true }],
    ['the premium_required code', { code: 'premium_required' }],
  ])('drops Crown when the server answers 403 with %s', async (_, body) => {
    await refreshMembership();
    status = () => json(200, free);
    audio = () => json(403, body);
    const request = getSignedAudio('gold', true);
    await expect(request).rejects.toMatchObject({ reason: 'premium' });
    expect(currentAccess()).not.toBe('crown');
    await settle();
    expect(currentAccess()).toBe('free');
  });

  it('drops Crown when the server sends a preview instead', async () => {
    await refreshMembership();
    status = () => json(200, free);
    audio = () =>
      json(200, {
        url: 'https://a.test/p',
        is_preview: true,
        premium_required: true,
      });
    expect((await getSignedAudio('gold', true)).isPreview).toBe(true);
    await settle();
    expect(currentAccess()).toBe('free');
  });
});

describe('a queue after Crown ends', () => {
  beforeEach(async () => {
    status = () =>
      json(200, crown({ crown_expires_at: '2026-12-23T12:02:00Z' }));
    await refreshMembership();
  });

  it('does not continue a paused song, even when it is fully buffered', async () => {
    await playCatalogue([premiumTrack()]);
    const player = fake.__player();
    player.playWhenReady = false;
    player.progress = { position: 60, duration: 200, buffered: 200 };
    await resume();
    expect(audioCalls).toHaveLength(1);

    player.playWhenReady = false;
    status = () => json(200, free);
    audio = refuse;
    await jest.advanceTimersByTimeAsync(3 * 60_000);
    const skipped = jest.fn();
    const stop = onTrackSkipped(skipped);
    await resume();
    expect(audioCalls).toHaveLength(2);
    expect(skipped).toHaveBeenCalledTimes(1);
    expect(player.playWhenReady).toBe(false);
    stop();
  });

  it('stops repeating the song', async () => {
    await playCatalogue([premiumTrack()]);
    const player = fake.__player();
    player.repeat = Player.RepeatMode.Track;
    await onPlaying(10, 200);
    expect(player.repeat).toBe(Player.RepeatMode.Track);

    status = () => json(200, free);
    await jest.advanceTimersByTimeAsync(3 * 60_000);
    await onPlaying(190, 200);
    expect(player.repeat).toBe(Player.RepeatMode.Off);
  });

  it('leaves songs open to everyone alone', async () => {
    await playCatalogue([{ ...premiumTrack(), premium: false }]);
    const player = fake.__player();
    player.playWhenReady = false;
    status = () => json(200, free);
    await jest.advanceTimersByTimeAsync(3 * 60_000);
    await resume();
    expect(audioCalls).toHaveLength(1);
    expect(player.playWhenReady).toBe(true);
  });
});
