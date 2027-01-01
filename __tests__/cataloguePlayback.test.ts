import * as Player from 'react-native-track-player';
import { signInBase44, signOutBase44 } from '../src/data/base44Source';
import { onPlayRecorded } from '../src/data/memberLibrary';
import { refreshMembership } from '../src/data/membership';
import { AudioRefused } from '../src/data/signedAudio';
import {
  endedPreviewId,
  limitPreviewRepeat,
  onPlaying,
  onTrackSkipped,
  playCatalogue,
  queueCopy,
  recoverPlayback,
  resume,
  resumeAfterError,
  seekWithin,
} from '../src/player/cataloguePlayback';
import { skip } from '../src/player/controls';
import { pendingSkip } from '../src/player/pendingSkip';
import { withQueue } from '../src/player/queueLock';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest'),
);

const fake = Player as unknown as {
  __reset: () => void;
  __player: () => {
    queue: Player.Track[];
    active: number;
    state: Player.State;
    repeat: Player.RepeatMode;
    playWhenReady: boolean;
    progress: { position: number; duration: number; buffered: number };
    loaded: string[];
    seeks: number[];
  };
};
const player = () => fake.__player();
const fetchMock = jest.spyOn(globalThis, 'fetch');
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status });

type Call = { name: string; body: Record<string, unknown> };
let calls: Call[];
let answers: Record<string, () => Response>;
let links: number;
let now: number;
let test = 0;

const named = (name: string) => calls.filter(call => call.name === name);
// Ids differ per test because refusals are remembered for a while.
const id = (name: string) => `${name}-${test}`;
const track = (name: string, premium = false) => ({
  id: id(name),
  title: name,
  artist: 'ASA',
  premium,
});
const ids = () => player().queue.map(item => item.catalogueId);
const preview = () =>
  json(200, {
    url: `https://audio.test/preview-${++links}`,
    is_signed: true,
    is_preview: true,
    preview_seconds: 30,
    premium_required: true,
  });
const refused = () =>
  json(404, { error: 'No separate preview', code: 'preview_unavailable' });

async function signIn(premium: boolean, email?: string) {
  fetchMock.mockImplementationOnce(async () =>
    json(200, {
      access_token: 'test-session',
      user: { id: 'm1', email },
    }),
  );
  await signInBase44('listener@example.com', 'test password');
  fetchMock.mockImplementationOnce(async () =>
    json(200, { entitlement: { full_track_playback: premium } }),
  );
  await refreshMembership();
}

beforeEach(async () => {
  test += 1;
  fake.__reset();
  calls = [];
  answers = {};
  links = 0;
  now = 1_800_000_000_000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  fetchMock.mockImplementation(async (url, init) => {
    const name = String(url).split('/functions/')[1];
    const body = JSON.parse(String(init?.body));
    calls.push({ name, body });
    return (
      answers[body.track_id]?.() ??
      json(200, {
        url: `https://audio.test/full-${++links}`,
        is_signed: true,
        is_preview: false,
      })
    );
  });
  await signIn(false);
});
afterEach(() => signOutBase44());
afterAll(() => jest.restoreAllMocks());

it('asks for a link only for the track that starts', async () => {
  await playCatalogue([track('a'), track('b'), track('c')], { start: 1 });

  expect(calls).toEqual([
    { name: 'getSignedAudioUrl', body: { track_id: id('b') } },
  ]);
  expect(ids()).toEqual([id('a'), id('b'), id('c')]);
  expect(player().active).toBe(1);
  // No placeholder ever reached the player.
  expect(player().loaded).toEqual(['https://audio.test/full-1']);
  expect(player().playWhenReady).toBe(true);
});

it('keeps the last song of a list active when it is picked', async () => {
  await playCatalogue([track('a'), track('b'), track('c')], { start: 2 });
  expect(ids()).toEqual([id('a'), id('b'), id('c')]);
  expect(player().active).toBe(2);

  await skip('previous');
  expect(player().active).toBe(1);
  expect(player().queue[1].url).toBe('https://audio.test/full-2');
});

it('shows the next track at once and asks for one link per track', async () => {
  await playCatalogue([track('a'), track('b'), track('c')]);
  let answer = () => {};
  const held = new Promise<void>(resolve => (answer = resolve));
  const usual = fetchMock.getMockImplementation()!;
  fetchMock.mockImplementation(async (...request) => {
    await held;
    return usual(...request);
  });

  const skips = [skip('next'), skip('next')];
  await new Promise<void>(resolve => setImmediate(() => resolve()));
  expect(pendingSkip()?.catalogueId).toBe(id('c'));
  expect(player().active).toBe(0);

  answer();
  await Promise.all(skips);
  expect(player().active).toBe(2);
  expect(player().loaded.join()).not.toContain('unresolved');
  expect(named('getSignedAudioUrl')).toHaveLength(3);
  await new Promise<void>(resolve => setTimeout(() => resolve(), 350));
  expect(pendingSkip()).toBeUndefined();
});

it('steps back within a queue of two', async () => {
  await playCatalogue([track('a'), track('b')], { start: 1 });
  await skip('previous');
  expect(ids()).toEqual([id('a'), id('b')]);
  expect(player().active).toBe(0);
  expect(player().loaded).toEqual([
    'https://audio.test/full-1',
    'https://audio.test/full-2',
  ]);
});

it('records one stream per full play, not on resume or seek', async () => {
  await playCatalogue([track('a'), track('b')]);
  expect(named('recordArtistStream')).toHaveLength(0);

  await onPlaying(1, 200);
  await onPlaying(2, 200);
  await resume();
  await onPlaying(0.5, 200);
  expect(named('recordArtistStream')).toEqual([
    { name: 'recordArtistStream', body: { track_id: id('a') } },
  ]);

  await skip('next');
  await onPlaying(1, 200);
  expect(named('recordArtistStream').map(call => call.body)).toEqual([
    { track_id: id('a') },
    { track_id: id('b') },
  ]);
});

it('counts a song on Repeat One once, however often it repeats', async () => {
  await playCatalogue([track('a'), track('b')]);
  await onPlaying(1, 200);
  player().repeat = Player.RepeatMode.Track;
  for (let repeat = 0; repeat < 5; repeat++) {
    await onPlaying(199, 200);
    await onPlaying(0.5, 200);
    // The link runs out during a long sequence and is renewed.
    now += 10 * 60_000;
    await recoverPlayback();
    await onPlaying(1, 200);
  }
  expect(named('recordArtistStream')).toHaveLength(1);
});

it('adds each full play to the history once, and never a preview', async () => {
  const played: string[] = [];
  const stop = onPlayRecorded(play => played.push(play.track.id));
  await signIn(false, 'listener@example.com');
  answers[id('p')] = preview;
  await playCatalogue([track('a'), track('p', true)]);
  await onPlaying(1, 200);
  await onPlaying(2, 200);
  await resume();
  await skip('next');
  await onPlaying(1, 30);
  await onPlaying(0.5, 30);
  expect(played).toEqual([id('a')]);
  expect(named('recordArtistStream')).toHaveLength(1);
  stop();
});

it('keeps playing when recording a stream fails', async () => {
  await playCatalogue([track('a')]);
  answers[id('a')] = () => json(500, { error: 'down' });
  await onPlaying(1, 200);
  await onPlaying(2, 200);
  expect(named('recordArtistStream')).toHaveLength(1);
  expect(player().playWhenReady).toBe(true);
});

it('asks for a preview of a Premium track and never credits it', async () => {
  answers[id('p')] = preview;
  await playCatalogue([track('p', true)], { start: 0 });
  await onPlaying(1, 30);

  expect(calls).toEqual([
    {
      name: 'getSignedAudioUrl',
      body: { track_id: id('p'), want_preview: true },
    },
  ]);
  expect(player().queue[0]).toMatchObject({
    isPreview: true,
    previewSeconds: 30,
  });
});

it('gives Premium members the full track', async () => {
  await signIn(true);
  await playCatalogue([track('p', true)], { start: 0 });
  expect(calls[0].body).toEqual({ track_id: id('p') });
  expect(player().queue[0].isPreview).toBe(false);
});

it('stops a preview at its limit and does not run on to the next song', async () => {
  answers[id('p')] = preview;
  await playCatalogue([track('p', true), track('b')], { start: 0 });
  jest.useFakeTimers({ doNotFake: ['Date'] });
  try {
    // The file claims the full song's length.
    await onPlaying(20, 252);
    await jest.advanceTimersByTimeAsync(5000);
    expect(player().playWhenReady).toBe(true);

    await onPlaying(29, 252);
    player().progress = { position: 29.7, duration: 252, buffered: 252 };
    await jest.advanceTimersByTimeAsync(800);
  } finally {
    jest.useRealTimers();
  }
  expect(player().playWhenReady).toBe(false);
  expect(player().active).toBe(0);
  expect(endedPreviewId()).toBe(player().queue[0].id);
  // Nothing was asked for the next song, and there was no seek to a false end.
  expect(calls).toHaveLength(1);
  expect(player().seeks).toEqual([]);

  // Playing it again starts from the beginning.
  await resume();
  expect(player().seeks).toEqual([0]);
  expect(player().playWhenReady).toBe(true);
  expect(endedPreviewId()).toBeUndefined();
});

it('keeps lock-screen seeking inside a preview, but not a full song', async () => {
  answers[id('p')] = preview;
  await playCatalogue([track('p', true)], { start: 0 });
  player().progress = { position: 5, duration: 252, buffered: 252 };
  await seekWithin(200);
  await playCatalogue([track('a')], { start: 0 });
  await seekWithin(200);
  expect(player().seeks).toEqual([30, 200]);
});

it('does not let a preview repeat', async () => {
  answers[id('p')] = preview;
  await playCatalogue([track('p', true)]);
  for (const mode of [Player.RepeatMode.Track, Player.RepeatMode.Queue]) {
    player().repeat = mode;
    await limitPreviewRepeat();
    expect(player().repeat).toBe(Player.RepeatMode.Off);
  }
});

it('tells the caller when the chosen track is refused, and asks once', async () => {
  answers[id('p')] = refused;
  const start = () => playCatalogue([track('p', true)], { start: 0 });
  await expect(start()).rejects.toMatchObject({ reason: 'premium' });
  await expect(start()).rejects.toBeInstanceOf(AudioRefused);
  expect(calls).toHaveLength(1);
  expect(player().queue).toEqual([]);
});

it('separates missing audio from a Premium refusal', async () => {
  answers[id('a')] = () =>
    json(404, { error: 'No audio available for this track' });
  await expect(playCatalogue([track('a')])).rejects.toMatchObject({
    reason: 'unavailable',
  });
});

it('starts an album at the first playable track', async () => {
  answers[id('p')] = refused;
  await playCatalogue([track('p', true), track('b')]);
  expect(ids()).toEqual([id('b')]);
});

it('prepares the next track near the end and drops refused ones', async () => {
  const skipped: string[] = [];
  const stop = onTrackSkipped(notice => skipped.push(notice.title));
  answers[id('p')] = refused;
  await playCatalogue([track('a'), track('p', true), track('c')]);

  await onPlaying(100, 200);
  expect(named('getSignedAudioUrl')).toHaveLength(1);

  await onPlaying(185, 200);
  expect(ids()).toEqual([id('a'), id('c')]);
  expect(skipped).toEqual(['p']);
  expect(player().queue[1].resolved).toBe(true);
  expect(player().active).toBe(0);

  // The next track already has its link.
  const before = named('getSignedAudioUrl').length;
  await skip('next');
  expect(named('getSignedAudioUrl')).toHaveLength(before);
  expect(player().loaded.join()).not.toContain('unresolved');
  stop();
});

it('gets a link when playback runs into a track without one', async () => {
  await playCatalogue([track('a'), track('b')]);
  await Player.default.skipToNext();
  player().state = Player.State.Error;

  expect(await recoverPlayback()).toBe(true);
  expect(player().loaded[2]).toBe('https://audio.test/full-2');
});

it('continues a track that the connection stopped, but not a paused one', async () => {
  await playCatalogue([track('a')]);
  await onPlaying(75, 200);
  expect(await resumeAfterError()).toBe(false);

  player().state = Player.State.Error;
  player().progress = { position: 0, duration: 0, buffered: 0 };
  player().playWhenReady = false;
  expect(await resumeAfterError()).toBe(false);
  expect(player().loaded).toHaveLength(1);

  player().playWhenReady = true;
  expect(await resumeAfterError()).toBe(true);
  expect(player().loaded).toHaveLength(2);
  expect(player().seeks).toContain(75);
  await onPlaying(76, 200);
  expect(named('recordArtistStream')).toHaveLength(1);
});

it('continues at the same position after a long pause', async () => {
  await playCatalogue([track('a')]);
  await onPlaying(75, 200);
  player().playWhenReady = false;
  player().progress = { position: 75, duration: 200, buffered: 120 };

  now += 5 * 60_000;
  await resume();
  expect(named('getSignedAudioUrl')).toHaveLength(1);

  now += 6 * 60_000;
  await resume();
  expect(named('getSignedAudioUrl')).toHaveLength(2);
  expect(player().seeks).toEqual([75]);
  expect(player().playWhenReady).toBe(true);
  // Still the same play.
  await onPlaying(76, 200);
  expect(named('recordArtistStream')).toHaveLength(1);
});

it('keeps buffered audio when a new link cannot be fetched', async () => {
  await playCatalogue([track('a')]);
  await onPlaying(75, 200);
  player().playWhenReady = false;
  now += 11 * 60_000;
  answers[id('a')] = () => json(500, { error: 'down' });
  await resume();
  expect(player().playWhenReady).toBe(true);
  expect(player().loaded).toHaveLength(1);
});

it('retries a failing track once with a new link', async () => {
  await playCatalogue([track('a')]);
  player().state = Player.State.Error;
  expect(await recoverPlayback()).toBe(true);
  expect(await recoverPlayback()).toBe(false);
  expect(named('getSignedAudioUrl')).toHaveLength(2);
});

it('counts playing a finished track again as a new play', async () => {
  await playCatalogue([track('a')]);
  await onPlaying(1, 200);
  player().state = Player.State.Ended;
  await resume();
  await onPlaying(1, 200);
  expect(named('recordArtistStream')).toHaveLength(2);
  expect(player().seeks).toEqual([0]);
});

it('lets the latest tap win', async () => {
  let release = () => {};
  const held = new Promise<void>(done => (release = done));
  const answer = fetchMock.getMockImplementation()!;
  fetchMock.mockImplementationOnce(async (...args) => {
    await held;
    return answer(...args);
  });
  const slow = playCatalogue([track('slow')]);
  await playCatalogue([track('b')]);
  release();
  expect(await slow).toBe(false);
  expect(ids()).toEqual([id('b')]);
});

it('never copies an audio link within the queue', async () => {
  await playCatalogue([track('a')]);
  const copy = queueCopy(player().queue[0]);
  expect(copy.url).not.toContain('audio.test');
  expect(copy.resolved).toBeUndefined();
  expect(copy.id).not.toBe(player().queue[0].id);
});

it('keeps the album and artist of a track through the queue', async () => {
  await playCatalogue([{ ...track('a'), albumId: 'al-1', artistId: 'ar-1' }]);
  const [queued] = player().queue;
  expect(queued).toMatchObject({ albumId: 'al-1', artistId: 'ar-1' });
  expect(queueCopy(queued)).toMatchObject({
    albumId: 'al-1',
    artistId: 'ar-1',
  });
});

const fullLink = () =>
  json(200, {
    url: `https://audio.test/full-${++links}`,
    is_signed: true,
    is_preview: false,
  });

it('keeps a seek made while paused when the link is renewed', async () => {
  await playCatalogue([track('a')]);
  await onPlaying(60, 300);
  player().playWhenReady = false;
  player().state = Player.State.Paused;
  player().progress = { position: 180, duration: 300, buffered: 200 };
  now += 10 * 60_000;
  await resume();
  expect(player().seeks).toEqual([180]);
});

it('uses the last known position when the player lost its place', async () => {
  await playCatalogue([track('a')]);
  await onPlaying(60, 300);
  player().state = Player.State.Error;
  await recoverPlayback();
  expect(player().seeks).toEqual([60]);
});

it('starts a preview from the beginning after the full song', async () => {
  await signIn(true);
  await playCatalogue([track('a', true)]);
  await onPlaying(120, 300);
  player().state = Player.State.Paused;
  player().progress = { position: 120, duration: 300, buffered: 130 };
  await signIn(false);
  answers[id('a')] = preview;
  await resume();
  expect(player().queue[0].isPreview).toBe(true);
  expect(player().seeks).toEqual([]);
});

it('credits the full song once after its preview', async () => {
  answers[id('a')] = preview;
  await playCatalogue([track('a', true)]);
  await onPlaying(10, 30);
  expect(named('recordArtistStream')).toHaveLength(0);

  await signIn(true);
  answers[id('a')] = fullLink;
  player().state = Player.State.Paused;
  player().progress = { position: 10, duration: 30, buffered: 12 };
  now += 10 * 60_000;
  await resume();
  await onPlaying(1, 300);
  await onPlaying(2, 300);
  expect(named('recordArtistStream')).toHaveLength(1);
  expect(player().seeks).toEqual([]);
});

it('asks again for a refused track when another member signs in', async () => {
  await signIn(true);
  answers[id('a')] = refused;
  await expect(playCatalogue([track('a', true)], { start: 0 })).rejects.toThrow(
    AudioRefused,
  );
  await signOutBase44();
  await signIn(true);
  answers[id('a')] = fullLink;
  expect(await playCatalogue([track('a', true)], { start: 0 })).toBe(true);
});

it('asks again for a refused track once Crown is confirmed', async () => {
  await signIn(true);
  answers[id('a')] = refused;
  await expect(playCatalogue([track('a', true)], { start: 0 })).rejects.toThrow(
    AudioRefused,
  );
  fetchMock.mockImplementationOnce(async () =>
    json(200, { entitlement: { full_track_playback: true } }),
  );
  await new Promise<void>(done => setImmediate(() => done()));
  await refreshMembership();
  answers[id('a')] = fullLink;
  expect(await playCatalogue([track('a', true)], { start: 0 })).toBe(true);
});

it('finishes swapping in a new link before the queue is reordered', async () => {
  await playCatalogue([track('a'), track('b'), track('c'), track('d')]);
  // The member moves the last song up right after the fresh copy went in and
  // before the old one is taken out.
  const add = Player.default.add;
  let move: Promise<unknown> = Promise.resolve();
  const spy = jest
    .spyOn(Player.default, 'add')
    .mockImplementationOnce(async (...args: unknown[]) => {
      await (add as (...all: unknown[]) => Promise<unknown>)(...args);
      move = withQueue(async () => {
        const from = player().queue.length - 1;
        await Player.default.move(from, 1);
      });
      await new Promise<void>(done => setImmediate(() => done()));
    });
  await onPlaying(190, 200);
  await move;
  spy.mockRestore();

  expect(ids()).toEqual([id('a'), id('d'), id('b'), id('c')]);
  expect(player().queue[2].resolved).toBe(true);
});

it('saves the title as RSM stores it in listening history', async () => {
  await signIn(false, 'listener@example.com');
  const heard: string[] = [];
  const stop = onPlayRecorded(play => heard.push(play.track.title));
  await playCatalogue([{ ...track('Praise'), storedTitle: '03 - Praise' }]);
  await onPlaying(1, 200);
  stop();
  expect(player().queue[0].title).toBe('Praise');
  expect(heard).toEqual(['03 - Praise']);
});
