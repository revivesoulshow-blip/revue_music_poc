import TrackPlayer, {
  RepeatMode,
  State,
  type Track,
} from 'react-native-track-player';
import {
  AudioRefused,
  getSignedAudio,
  recordStream,
} from '../data/signedAudio';
import { currentSession } from '../data/base44Source';
import {
  crownEndsAt,
  currentAccess,
  onAccessChanged,
} from '../data/membership';
import { recordPlay } from '../data/memberLibrary';
import { findSimilar, isAutoplayOn } from './autoplay';
import { setPendingSkip } from './pendingSkip';
import { withQueue } from './queueLock';
import { currentQueueVersion, nextQueueVersion, setupPlayer } from './setup';

// Plays the live catalogue. The native queue holds every track, but a track
// only gets its audio link when it starts, or shortly before when playback
// runs on into it: the links last ten minutes and belong to one track each
// (handoff 04). Until then it has a placeholder address that cannot load.

export type CatalogueTrack = {
  id: string;
  title: string;
  // The title as RSM stores it, when the app shows it differently.
  storedTitle?: string;
  artist: string;
  album?: string;
  artworkUrl?: string;
  premium?: boolean;
  // For opening the track's album and artist from the player.
  albumId?: string;
  artistId?: string;
};

// Renew a link a minute before the server's ten-minute limit.
const LINK_LIFE_MS = 9 * 60_000;
const PREPARE_NEXT_SEC = 20;
const PREPARE_RETRY_MS = 5_000;
const RECOVER_EVERY_MS = 5 * 60_000;
const REFUSAL_MS = 5 * 60_000;
const STALL_MS = 8_000;
// How many tracks in a row may turn out to be unplayable before giving up.
const MAX_REFUSED = 5;
// How many songs Autoplay adds at a time.
const AUTOPLAY_BATCH = 10;

let copies = 0;

export const isCatalogueTrack = (
  track?: Track,
): track is Track & { catalogueId: string } =>
  typeof track?.catalogueId === 'string';

const unresolved = (track: CatalogueTrack): Track => ({
  id: `${track.id}#${++copies}`,
  catalogueId: track.id,
  url: `https://unresolved.invalid/${track.id}`,
  title: track.title,
  storedTitle: track.storedTitle,
  artist: track.artist,
  album: track.album,
  artwork: track.artworkUrl,
  premium: track.premium === true,
  albumId: track.albumId,
  artistId: track.artistId,
});

// Another copy of a queued track. It must not share the original's link.
export function queueCopy(track: Track): Track {
  if (!isCatalogueTrack(track))
    return { ...track, id: `${track.id}-queued-${++copies}` };
  return unresolved({
    id: String(track.catalogueId),
    title: track.title ?? '',
    storedTitle: track.storedTitle,
    artist: track.artist ?? '',
    album: track.album,
    artworkUrl: track.artwork,
    premium: track.premium,
    albumId: track.albumId,
    artistId: track.artistId,
  });
}

// How much of the track the member may hear. A preview stops at the server's
// limit even when its file is longer, or says it is (handoff 15, section 4).
export const playableSeconds = (track: Track | undefined, duration: number) =>
  track?.isPreview && Number(track.previewSeconds) > 0
    ? Math.min(duration, Number(track.previewSeconds))
    : duration;

// Seeking from the lock screen, a headset or a car.
export async function seekWithin(position: number) {
  const [track, { duration }] = await Promise.all([
    TrackPlayer.getActiveTrack(),
    TrackPlayer.getProgress(),
  ]);
  const end = playableSeconds(track, duration);
  setEndedPreview(undefined);
  await TrackPlayer.seekTo(end > 0 ? Math.min(position, end) : position);
}

// --- The end of a preview ---------------------------------------------------

// A preview stops at its end and the queue waits: previews may not run on into
// each other (handoff 15, section 4). The player is paused just before the end,
// because RSM's preview files give the full song's length, and both running out
// of audio and seeking to that length would go wrong.
const PREVIEW_MARGIN_SEC = 0.3;
let endedPreview: string | undefined;
let previewTimer: ReturnType<typeof setTimeout> | undefined;
const endedListeners = new Set<() => void>();

function setEndedPreview(id: string | undefined) {
  if (id === endedPreview) return;
  endedPreview = id;
  endedListeners.forEach(listener => listener());
}

// The queue id of the preview that has just finished.
export const endedPreviewId = () => endedPreview;
export function onPreviewEnded(listener: () => void) {
  endedListeners.add(listener);
  return () => {
    endedListeners.delete(listener);
  };
}

function watchPreviewEnd(track: Track, position: number, duration: number) {
  clearTimeout(previewTimer);
  const stopAt = playableSeconds(track, duration) - PREVIEW_MARGIN_SEC;
  // Progress arrives about once a second; the timer covers the last part.
  if (duration <= 0 || stopAt - position > 1.5) return;
  previewTimer = setTimeout(async () => {
    const [active, progress, { state }] = await Promise.all([
      TrackPlayer.getActiveTrack(),
      TrackPlayer.getProgress(),
      TrackPlayer.getPlaybackState(),
    ]);
    // The member may have paused, skipped or gone back in the meantime.
    if (
      active?.id !== track.id ||
      state !== State.Playing ||
      progress.position < stopAt - 1
    )
      return;
    await TrackPlayer.pause();
    setEndedPreview(String(track.id));
  }, Math.max(0, stopAt - position) * 1000);
}

// A full Premium track that the member's Crown no longer covers.
const crownLapsed = (track: Track) =>
  track.premium === true &&
  track.resolved === true &&
  !track.isPreview &&
  (currentAccess() === 'free' ||
    (typeof track.crownUntil === 'number' && Date.now() >= track.crownUntil));

const isStale = (track: Track) =>
  !track.resolved ||
  crownLapsed(track) ||
  (typeof track.signedAt === 'number' &&
    Date.now() - track.signedAt > LINK_LIFE_MS);

// --- Notices ----------------------------------------------------------------

export type PlaybackNotice = { title: string; reason: AudioRefused['reason'] };
const noticeListeners = new Set<(notice: PlaybackNotice) => void>();

export function onTrackSkipped(listener: (notice: PlaybackNotice) => void) {
  noticeListeners.add(listener);
  return () => {
    noticeListeners.delete(listener);
  };
}

const notifySkipped = (track: Track, error: AudioRefused) =>
  noticeListeners.forEach(listener =>
    listener({ title: track.title ?? 'This track', reason: error.reason }),
  );

// --- Links ------------------------------------------------------------------

// Remember refusals for a while, so moving back and forth in a queue does not
// keep asking for a track the server has already refused. A refusal counts only
// for the member who got it, and one for Crown only until Crown is confirmed.
const refusals = new Map<
  string,
  { at: number; session: object; error: AudioRefused }
>();

onAccessChanged(() => {
  if (currentAccess() !== 'crown') return;
  for (const [key, { error }] of refusals)
    if (error.reason === 'premium') refusals.delete(key);
});

async function resolve(track: Track): Promise<Track> {
  const id = String(track.catalogueId);
  const key = `${id}/${currentAccess()}`;
  const refused = refusals.get(key);
  const session = currentSession();
  if (
    refused &&
    refused.session === session &&
    Date.now() - refused.at < REFUSAL_MS
  )
    throw refused.error;
  const crownUntil = crownEndsAt();
  try {
    const audio = await getSignedAudio(id, track.premium === true);
    return {
      ...track,
      url: audio.url,
      resolved: true,
      signedAt: audio.signedAt,
      isPreview: audio.isPreview,
      previewSeconds: audio.previewSeconds,
      crownUntil,
    };
  } catch (error) {
    if (error instanceof AudioRefused)
      refusals.set(key, { at: Date.now(), session, error });
    throw error;
  }
}

async function neighbour(step: 1 | -1) {
  const [queue, active, repeat] = await Promise.all([
    TrackPlayer.getQueue(),
    TrackPlayer.getActiveTrackIndex(),
    TrackPlayer.getRepeatMode(),
  ]);
  if (active === undefined) return undefined;
  let index = active + step;
  if (repeat === RepeatMode.Queue)
    index = (index + queue.length) % queue.length;
  if (index === active || !queue[index]) return undefined;
  return { index, track: queue[index] };
}

// Autoplay: adds songs by the same artist or in the same genre behind the last
// track. Returns whether anything was added.
async function extendQueue(): Promise<boolean> {
  const version = currentQueueVersion();
  const last = await TrackPlayer.getActiveTrack();
  // A finished preview stops, so the member sees why it ended.
  if (!isCatalogueTrack(last) || last.isPreview) return false;
  if ((await TrackPlayer.getRepeatMode()) !== RepeatMode.Off) return false;
  if (!(await isAutoplayOn())) return false;
  const similar = await findSimilar(last.catalogueId);
  return withQueue(async () => {
    const [queue, active, on] = await Promise.all([
      TrackPlayer.getQueue(),
      TrackPlayer.getActiveTrackIndex(),
      isAutoplayOn(),
    ]);
    // The queue or the setting may have changed during the search.
    if (
      !on ||
      version !== currentQueueVersion() ||
      active !== queue.length - 1 ||
      queue[active].id !== last.id
    )
      return false;
    const queued = new Set(queue.map(track => track.catalogueId));
    const crown = currentAccess() === 'crown';
    const more = similar
      // Only songs the member is known to hear in full.
      .filter(track => !queued.has(track.id) && (crown || !track.premium))
      .slice(0, AUTOPLAY_BATCH);
    if (!more.length) return false;
    await TrackPlayer.add(
      more.map(track => ({ ...unresolved(track), autoplay: true })),
    );
    return true;
  });
}

// Takes out the songs Autoplay added that have not played yet.
export const removeAutoplayTracks = () =>
  withQueue(async () => {
    const [queue, active] = await Promise.all([
      TrackPlayer.getQueue(),
      TrackPlayer.getActiveTrackIndex(),
    ]);
    const added = queue.flatMap((track, index) =>
      track.autoplay && index > (active ?? -1) ? [index] : [],
    );
    if (added.length) await TrackPlayer.remove(added);
  });

// Where a queued track is now. Undefined when it is gone or already playing:
// the active track is only ever reloaded.
async function waitingIndex(track: Track) {
  const queue = await TrackPlayer.getQueue();
  const index = queue.findIndex(item => item.id === track.id);
  return index < 0 || index === (await TrackPlayer.getActiveTrackIndex())
    ? undefined
    : index;
}

const replaceInQueue = (track: Track) =>
  withQueue(async () => {
    const index = await waitingIndex(track);
    if (index === undefined) return;
    // Added before the old copy goes: iOS loses its place when a track is put
    // in front of the only one in the queue.
    await TrackPlayer.add(track, index);
    await TrackPlayer.remove([index + 1]);
  });

const removeFromQueue = (track: Track) =>
  withQueue(async () => {
    const index = await waitingIndex(track);
    if (index === undefined) return false;
    await TrackPlayer.remove([index]);
    return true;
  });

// Makes the next (or previous) track playable and drops tracks the member
// cannot play on the way. Returns false when nothing is left to play there.
let preparing: Promise<boolean> | null = null;
export async function prepareNeighbour(step: 1 | -1): Promise<boolean> {
  // One at a time, so two callers never edit the same part of the queue.
  while (preparing) await preparing.catch(() => {});
  const run = prepare(step);
  preparing = run;
  try {
    return await run;
  } finally {
    if (preparing === run) preparing = null;
  }
}

async function prepare(step: 1 | -1): Promise<boolean> {
  const version = currentQueueVersion();
  for (let refused = 0; refused < MAX_REFUSED; refused++) {
    let next = await neighbour(step);
    if (!next && step === 1 && (await extendQueue()))
      next = await neighbour(step);
    if (!next) return false;
    if (!isCatalogueTrack(next.track) || !isStale(next.track)) return true;
    try {
      const fresh = await resolve(next.track);
      if (fresh.autoplay && fresh.isPreview) throw new AudioRefused('premium');
      if (version !== currentQueueVersion()) return false;
      await replaceInQueue(fresh);
      return true;
    } catch (error) {
      if (!(error instanceof AudioRefused)) throw error;
      if (version !== currentQueueVersion()) return false;
      if (!(await removeFromQueue(next.track))) return false;
      // The member did not choose an Autoplay song, so it goes quietly.
      if (!next.track.autoplay) notifySkipped(next.track, error);
    }
  }
  return false;
}

// --- Starting a queue -------------------------------------------------------

// Starts a new queue. With `start` the member picked that track, and a refusal
// is thrown to the caller; otherwise the first playable track starts. Returns
// false when a newer request took over.
export async function playCatalogue(
  list: CatalogueTrack[],
  { start, shuffle }: { start?: number; shuffle?: boolean } = {},
): Promise<boolean> {
  const version = nextQueueVersion();
  const tracks = [...list];
  if (shuffle)
    for (let index = tracks.length - 1; index > 0; index--) {
      const pick = Math.floor(Math.random() * (index + 1));
      [tracks[index], tracks[pick]] = [tracks[pick], tracks[index]];
    }
  const queue = tracks.map(unresolved);
  let first: Track | undefined;
  let index = start ?? 0;
  let refusal: AudioRefused | undefined;
  for (let refused = 0; !first && refused < MAX_REFUSED; refused++) {
    if (!queue[index]) break;
    try {
      first = await resolve(queue[index]);
    } catch (error) {
      if (start !== undefined || !(error instanceof AudioRefused)) throw error;
      refusal = refusal ?? error;
      queue.splice(index, 1);
    }
  }
  if (version !== currentQueueVersion()) return false;
  if (!first) throw refusal ?? new AudioRefused('unavailable');

  await setupPlayer({ empty: true });
  const playable = first;
  return withQueue(async () => {
    if (version !== currentQueueVersion()) return false;
    forgetPlayback();
    setPendingSkip(undefined);
    await TrackPlayer.reset();
    await TrackPlayer.setRepeatMode(RepeatMode.Off);
    // The playable track goes in first so the player never loads a placeholder.
    const before = queue.slice(0, index);
    const after = queue.slice(index + 1);
    if (after.length) {
      await TrackPlayer.add([playable, ...after]);
      if (before.length) await TrackPlayer.add(before, 0);
    } else {
      // iOS loses its place when tracks are put in front of the only one in the
      // queue, so the last track of a list is moved behind the others instead.
      await TrackPlayer.add([playable, ...before]);
      if (before.length) await TrackPlayer.move(0, before.length);
    }
    await TrackPlayer.play();
    return true;
  });
}

// --- Playing on -------------------------------------------------------------

// The queue entry whose play start was recorded. Undefined until this run of
// the app's code has started something itself.
let recordedId: string | undefined;
let lastPosition: { id: string; at: number } | undefined;
let lastPrepare = 0;
let lastRecovery: { id: string; at: number } | undefined;

function forgetPlayback() {
  recordedId = '';
  lastPosition = undefined;
  lastPrepare = 0;
  lastRecovery = undefined;
}

// Where the member is in the active track, including a seek made while paused.
async function activePosition(track: Track) {
  // The player may still report the position of the track before.
  if (!track.resolved) return 0;
  const [{ position }, { state }] = await Promise.all([
    TrackPlayer.getProgress(),
    TrackPlayer.getPlaybackState(),
  ]);
  if (
    position > 0 ||
    state === State.Paused ||
    state === State.Ready ||
    state === State.Playing ||
    state === State.Buffering
  )
    return position;
  // After an error the player has lost its place.
  return lastPosition && lastPosition.id === track.id ? lastPosition.at : 0;
}

// Loads the active track again with a new link and continues where it was.
async function reloadActive(play: boolean, fromStart = false) {
  const track = await TrackPlayer.getActiveTrack();
  if (!isCatalogueTrack(track)) return false;
  const version = currentQueueVersion();
  const fresh = await resolve(track);
  if (
    version !== currentQueueVersion() ||
    (await TrackPlayer.getActiveTrack())?.id !== track.id
  )
    return false;
  const wasPreview = track.isPreview === true;
  let position = fromStart ? 0 : await activePosition(track);
  // A place in the full song means nothing in its preview, and the other way
  // round.
  if (
    fresh.isPreview !== wasPreview ||
    (fresh.isPreview && position >= Number(fresh.previewSeconds) - 1)
  )
    position = 0;
  await TrackPlayer.load(fresh);
  lastPosition = { id: String(track.id), at: position };
  // Only the preview has played so far, so the full song is still to be
  // credited.
  if (track.resolved && wasPreview && !fresh.isPreview) recordedId = '';
  if (position > 1) await TrackPlayer.seekTo(position);
  if (play) await TrackPlayer.play();
  return true;
}

async function fullyBuffered() {
  const { buffered, duration } = await TrackPlayer.getProgress();
  return duration > 0 && buffered >= duration - 1;
}

// Play, for every play button and remote control. Renews the link when the
// track was paused for too long to continue on it.
export async function resume() {
  const track = await TrackPlayer.getActiveTrack();
  if (!isCatalogueTrack(track)) {
    await TrackPlayer.play();
    return;
  }
  const { state } = await TrackPlayer.getPlaybackState();
  const previewDone = endedPreview === String(track.id);
  setEndedPreview(undefined);
  if (state === State.Ended || previewDone) {
    // Playing a finished track again is a new play.
    recordedId = '';
    lastPosition = undefined;
    if (isStale(track)) await reloadActive(true, true);
    else {
      await TrackPlayer.seekTo(0);
      await TrackPlayer.play();
    }
    return;
  }
  if (state === State.Error || !track.resolved) {
    await reloadActive(true);
    return;
  }
  const lapsed = crownLapsed(track);
  if (lapsed || (isStale(track) && !(await fullyBuffered()))) {
    try {
      await reloadActive(true);
      return;
    } catch (error) {
      // The server no longer lets the member play it.
      if (error instanceof AudioRefused) {
        await leaveActive(track, error);
        return;
      }
      if (lapsed) throw error;
      // Keep going on what is already buffered (handoff 08, section 3).
    }
  }
  await TrackPlayer.play();
}

// Moves past an active track that the member cannot play.
async function leaveActive(track: Track, error: AudioRefused) {
  notifySkipped(track, error);
  if (!(await prepareNeighbour(1))) return;
  if ((await TrackPlayer.getActiveTrack())?.id !== track.id) return;
  await TrackPlayer.skipToNext();
  await TrackPlayer.play();
  await removeFromQueue(track);
}

// The queue ended before Autoplay had added anything, for example after a song
// shorter than the time it needs.
export async function continueAfterQueue(): Promise<boolean> {
  const version = currentQueueVersion();
  const last = await TrackPlayer.getActiveTrack();
  if (!isCatalogueTrack(last) || !(await isAutoplayOn())) return false;
  if (!(await prepareNeighbour(1))) return false;
  const [active, { state }] = await Promise.all([
    TrackPlayer.getActiveTrack(),
    TrackPlayer.getPlaybackState(),
  ]);
  // The member may have started something in the meantime.
  if (
    version !== currentQueueVersion() ||
    active?.id !== last.id ||
    state !== State.Ended
  )
    return false;
  await TrackPlayer.skipToNext();
  await TrackPlayer.play();
  return true;
}

// A track failed to load: its link expired, or playback ran into a track that
// had no link yet. Try once with a new link, then leave the error to the
// player. Returns whether playback was recovered.
export async function recoverPlayback(): Promise<boolean> {
  const track = await TrackPlayer.getActiveTrack();
  if (!isCatalogueTrack(track)) return false;
  if (track.resolved) {
    if (
      lastRecovery &&
      lastRecovery.id === track.id &&
      Date.now() - lastRecovery.at < RECOVER_EVERY_MS
    )
      return false;
    lastRecovery = { id: String(track.id), at: Date.now() };
  }
  try {
    return await reloadActive(await TrackPlayer.getPlayWhenReady());
  } catch (error) {
    if (!(error instanceof AudioRefused)) throw error;
    await leaveActive(track, error);
    return false;
  }
}

// The connection is back. Continues a track that failed while the member still
// wanted to hear it; anything the member paused stays paused.
export async function resumeAfterError(): Promise<boolean> {
  const [track, { state }, wanted] = await Promise.all([
    TrackPlayer.getActiveTrack(),
    TrackPlayer.getPlaybackState(),
    TrackPlayer.getPlayWhenReady(),
  ]);
  if (!isCatalogueTrack(track) || state !== State.Error || !wanted)
    return false;
  try {
    return await reloadActive(true);
  } catch (error) {
    if (!(error instanceof AudioRefused)) throw error;
    await leaveActive(track, error);
    return false;
  }
}

// Some players wait for data instead of failing when a link has expired.
let stallTimer: ReturnType<typeof setTimeout> | undefined;
export function watchStall(state: State) {
  clearTimeout(stallTimer);
  if (state !== State.Buffering && state !== State.Loading) return;
  stallTimer = setTimeout(async () => {
    try {
      const track = await TrackPlayer.getActiveTrack();
      if (isCatalogueTrack(track) && track.resolved && isStale(track))
        await recoverPlayback();
    } catch {
      // The player keeps waiting; the member can still retry.
    }
  }, STALL_MS);
}

// A preview may not repeat on its own (handoff 04, section 6), nor may a full
// track after the member's Crown has ended: repeating asks the server nothing.
export async function limitPreviewRepeat() {
  const [track, repeat, queue] = await Promise.all([
    TrackPlayer.getActiveTrack(),
    TrackPlayer.getRepeatMode(),
    TrackPlayer.getQueue(),
  ]);
  if (
    track &&
    (track.isPreview || crownLapsed(track)) &&
    (repeat === RepeatMode.Track ||
      (repeat === RepeatMode.Queue && queue.length === 1))
  )
    await TrackPlayer.setRepeatMode(RepeatMode.Off);
}

// Called about once a second while audio is playing.
export async function onPlaying(position: number, duration: number) {
  const track = await TrackPlayer.getActiveTrack();
  if (!isCatalogueTrack(track) || !track.resolved) return;
  const id = String(track.id);
  lastPosition = { id, at: position };
  if (crownLapsed(track)) await limitPreviewRepeat();

  if (recordedId !== id) {
    // With no history and a track well under way, the app's code restarted
    // around a running player: this play was already recorded.
    const alreadyRunning = recordedId === undefined && position > 10;
    recordedId = id;
    // RSM keeps previews out of both artist credit and listening history.
    if (!alreadyRunning && !track.isPreview) {
      recordStream(String(track.catalogueId));
      recordPlay({
        id: String(track.catalogueId),
        title: track.storedTitle ?? track.title ?? '',
        artist: track.artist ?? '',
        artworkUrl: track.artwork,
      });
    }
  }

  if (track.isPreview) {
    watchPreviewEnd(track, position, duration);
    return;
  }

  if (
    duration > 0 &&
    duration - position <= PREPARE_NEXT_SEC &&
    Date.now() - lastPrepare > PREPARE_RETRY_MS &&
    (await TrackPlayer.getRepeatMode()) !== RepeatMode.Track
  ) {
    lastPrepare = Date.now();
    // A failure here is retried on a later tick, then when the track starts.
    await prepareNeighbour(1).catch(() => {});
  }
}
