// An in-memory player with the native queue's behaviour: indexes shift as
// tracks are added and removed, and load() replaces the active track.
const named = keys => Object.fromEntries(keys.map(key => [key, key]));
const State = {
  None: 'none',
  Playing: 'playing',
  Paused: 'paused',
  Stopped: 'stopped',
  Ready: 'ready',
  Buffering: 'buffering',
  Loading: 'loading',
  Error: 'error',
  Ended: 'ended',
};
const RepeatMode = { Off: 0, Track: 1, Queue: 2 };

let player;
const reset = () => {
  player = {
    queue: [],
    active: undefined,
    repeat: RepeatMode.Off,
    playWhenReady: false,
    state: State.None,
    progress: { position: 0, duration: 0, buffered: 0 },
    loaded: [],
    seeks: [],
  };
};
reset();

// Every address the player was asked to load, in order.
const activate = index => {
  player.active = index;
  player.state = State.Playing;
  player.loaded.push(player.queue[index].url);
};
const step = by => {
  const size = player.queue.length;
  let next = player.active + by;
  if (player.repeat === RepeatMode.Queue) next = (next + size) % size;
  if (player.queue[next]) activate(next);
};

const TrackPlayer = {
  setupPlayer: async () => {},
  updateOptions: async () => {},
  reset: async () => {
    player.queue = [];
    player.active = undefined;
    player.state = State.None;
  },
  getQueue: async () => [...player.queue],
  getActiveTrackIndex: async () => player.active,
  getActiveTrack: async () => player.queue[player.active],
  getRepeatMode: async () => player.repeat,
  setRepeatMode: async mode => {
    player.repeat = mode;
  },
  getPlayWhenReady: async () => player.playWhenReady,
  getPlaybackState: async () => ({ state: player.state }),
  getProgress: async () => player.progress,
  add: async (tracks, before = player.queue.length) => {
    const list = [].concat(tracks);
    const size = player.queue.length;
    player.queue.splice(before, 0, ...list);
    if (player.active === undefined) activate(0);
    // iOS does not shift the active index when the queue held one track.
    else if (size > 1 && before <= player.active) player.active += list.length;
  },
  move: async (from, to) => {
    const [track] = player.queue.splice(from, 1);
    player.queue.splice(to, 0, track);
    if (from === player.active) player.active = to;
  },
  remove: async indexes => {
    for (const index of [...indexes].sort((a, b) => b - a)) {
      player.queue.splice(index, 1);
      if (index < player.active) player.active -= 1;
    }
  },
  load: async track => {
    player.queue[player.active] = track;
    activate(player.active);
  },
  play: async () => {
    player.playWhenReady = true;
  },
  pause: async () => {
    player.playWhenReady = false;
  },
  seekTo: async position => {
    player.seeks.push(position);
  },
  skipToNext: async () => step(1),
  skipToPrevious: async () => step(-1),
  addEventListener: () => ({ remove() {} }),
};

module.exports = {
  __esModule: true,
  default: TrackPlayer,
  __reset: reset,
  __player: () => player,
  State,
  RepeatMode,
  Capability: named([
    'Play',
    'Pause',
    'SkipToNext',
    'SkipToPrevious',
    'SeekTo',
    'Stop',
  ]),
  IOSCategory: named(['Playback']),
  AppKilledPlaybackBehavior: named(['StopPlaybackAndRemoveNotification']),
  Event: {},
  useActiveTrack: () => undefined,
};
