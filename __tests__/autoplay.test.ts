import * as Player from 'react-native-track-player';
import { signInBase44, signOutBase44 } from '../src/data/base44Source';
import { saveAutoplay, setSimilarFinder } from '../src/player/autoplay';
import {
  continueAfterQueue,
  onPlaying,
  onTrackSkipped,
  playCatalogue,
  removeAutoplayTracks,
  type CatalogueTrack,
} from '../src/player/cataloguePlayback';
import { skip } from '../src/player/controls';
import { refreshMembership } from '../src/data/membership';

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
    active: number;
    state: Player.State;
    repeat: Player.RepeatMode;
    playWhenReady: boolean;
  };
};
const player = () => fake.__player();
const ids = () => player().queue.map(item => item.catalogueId);
const fetchMock = jest.spyOn(globalThis, 'fetch');
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status });
const song = (id: string, premium = false): CatalogueTrack => ({
  id,
  title: id,
  artist: 'ASA',
  premium,
});

let previews: string[];
let similar: CatalogueTrack[];
const find = jest.fn(async (_id: string) => similar);

async function signIn(premium: boolean) {
  fetchMock.mockImplementationOnce(async () =>
    json(200, {
      access_token: 'test-session',
      user: { id: 'm1' },
    }),
  );
  await signInBase44('listener@example.com', 'test password');
  fetchMock.mockImplementationOnce(async () =>
    json(200, { entitlement: { full_track_playback: premium } }),
  );
  await refreshMembership();
}

beforeEach(async () => {
  fake.__reset();
  previews = [];
  similar = [song('b'), song('gold', true), song('a'), song('c')];
  find.mockClear();
  fetchMock.mockImplementation(async (_url, init) => {
    const { track_id } = JSON.parse(String(init?.body));
    return json(200, {
      url: `https://audio.test/${track_id}`,
      is_preview: previews.includes(track_id),
    });
  });
  setSimilarFinder(find);
  await saveAutoplay(true);
  await signIn(false);
});
afterEach(() => signOutBase44());
afterAll(() => jest.restoreAllMocks());

it('adds similar songs shortly before the last one ends', async () => {
  await playCatalogue([song('a')]);
  await onPlaying(5, 60);
  expect(find).not.toHaveBeenCalled();

  await onPlaying(45, 60);
  expect(find).toHaveBeenCalledWith('a');
  // Neither the song that is already queued nor the Premium one.
  expect(ids()).toEqual(['a', 'b', 'c']);
  expect(player().active).toBe(0);
  expect(player().queue[1].url).toBe('https://audio.test/b');
});

it('offers Premium songs to Premium members', async () => {
  await signIn(true);
  await playCatalogue([song('a')]);
  await onPlaying(45, 60);
  expect(ids()).toEqual(['a', 'b', 'gold', 'c']);
});

it('leaves out a song that turns out to be a preview, without a message', async () => {
  const skipped = jest.fn();
  const stop = onTrackSkipped(skipped);
  previews = ['b'];
  await playCatalogue([song('a')]);
  await onPlaying(45, 60);
  stop();
  expect(ids()).toEqual(['a', 'c']);
  expect(skipped).not.toHaveBeenCalled();
});

it('only extends a queue that is about to end', async () => {
  await playCatalogue([song('a'), song('z')]);
  await onPlaying(45, 60);
  expect(ids()).toEqual(['a', 'z']);

  await skip('next');
  player().repeat = Player.RepeatMode.Queue;
  await onPlaying(45, 60);
  expect(find).not.toHaveBeenCalled();
});

it('stops after a preview and when it is turned off', async () => {
  previews = ['gold'];
  await playCatalogue([song('gold', true)]);
  await onPlaying(20, 30);
  expect(ids()).toEqual(['gold']);

  await saveAutoplay(false);
  await playCatalogue([song('a')]);
  await onPlaying(45, 60);
  player().state = Player.State.Ended;
  expect(await continueAfterQueue()).toBe(false);
  expect(ids()).toEqual(['a']);
  expect(find).not.toHaveBeenCalled();
});

it('moves on with Next, and when the queue ended first', async () => {
  await playCatalogue([song('a')]);
  await skip('next');
  expect(player().queue[player().active].catalogueId).toBe('b');

  similar = [song('d')];
  await playCatalogue([song('a')]);
  player().state = Player.State.Ended;
  expect(await continueAfterQueue()).toBe(true);
  expect(player().queue[player().active].catalogueId).toBe('d');
});

it('takes its songs out again when it is turned off', async () => {
  await playCatalogue([song('a')]);
  await onPlaying(45, 60);
  await skip('next');
  await removeAutoplayTracks();
  expect(ids()).toEqual(['a', 'b']);
  expect(player().active).toBe(1);
});
