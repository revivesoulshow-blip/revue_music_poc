import {
  createEntity,
  currentMemberEmail,
  deleteEntity,
  getEntity,
  invokeBase44Function,
  queryEntity,
  updateEntity,
} from './base44Source';

// The member's favorites, playlists and listening history (handoff 05). The
// server only accepts rows that carry the signed-in member's email.

export type MemberTrack = {
  id: string;
  // As RSM stores it, which can include a track number.
  title: string;
  artist: string;
  artworkUrl?: string;
};

export type MemberPlaylist = {
  id: string;
  title: string;
  trackIds: string[];
  // Someone else's playlist that this member helps edit. They can change it
  // but not delete it.
  shared: boolean;
  isPrivate: boolean;
};

export type MemberPlay = { track: MemberTrack; at: number };

type Row = Record<string, unknown>;

const PAGE = 100;
const MAX_LIKES = 1000;
const HISTORY_LIMIT = 100;
const HISTORY_DAYS = 30;

const text = (value: unknown) =>
  typeof value === 'string' && value.trim() ? value.trim() : undefined;

function memberEmail() {
  const email = currentMemberEmail();
  if (!email) throw new Error('The member profile has no email address.');
  return email;
}

const toTrack = (row: Row): MemberTrack => ({
  id: String(row.track_id),
  title: text(row.track_title) ?? 'Untitled',
  artist: text(row.artist_name) ?? 'Revive Soul Music',
  artworkUrl: text(row.cover_image_url),
});

// The display copy stored on a Like or ListeningHistory row.
const trackFields = (track: MemberTrack) => ({
  track_id: track.id,
  track_title: track.title,
  artist_name: track.artist,
  ...(track.artworkUrl ? { cover_image_url: track.artworkUrl } : {}),
});

// --- Favorites --------------------------------------------------------------

export async function listLikes(): Promise<MemberTrack[]> {
  const q = { user_email: memberEmail() };
  const rows: Row[] = [];
  while (rows.length < MAX_LIKES) {
    const page = await queryEntity<Row>('Like', {
      q,
      sort: '-created_date',
      limit: PAGE,
      skip: rows.length || undefined,
    });
    rows.push(...page);
    if (page.length < PAGE) break;
  }
  const seen = new Map<string, MemberTrack>();
  for (const row of rows)
    if (text(row.track_id) && !seen.has(String(row.track_id)))
      seen.set(String(row.track_id), toTrack(row));
  return [...seen.values()];
}

const likeRows = (trackId: string) =>
  queryEntity<Row>('Like', {
    q: { user_email: memberEmail(), track_id: trackId },
    limit: 20,
  });

export async function likeTrack(track: MemberTrack) {
  // The server does not stop duplicates, so look first (handoff 05).
  if ((await likeRows(track.id)).length) return;
  await createEntity('Like', {
    user_email: memberEmail(),
    ...trackFields(track),
  });
  // Tells the creator once. A failure must not undo the like.
  invokeBase44Function('notifyTrackLiked', { track_id: track.id }).catch(
    () => {},
  );
}

export async function unlikeTrack(trackId: string) {
  const rows = await likeRows(trackId);
  await Promise.all(rows.map(row => deleteEntity('Like', String(row.id))));
}

// --- Playlists --------------------------------------------------------------

const trackIdsOf = (row: Row) =>
  (Array.isArray(row.track_ids) ? row.track_ids : []).map(String);

const toPlaylist = (row: Row, shared = false): MemberPlaylist => ({
  id: String(row.id),
  title: text(row.name) ?? 'Playlist',
  trackIds: trackIdsOf(row),
  shared,
  isPrivate: row.is_public !== true,
});

export async function listPlaylists(): Promise<MemberPlaylist[]> {
  const email = memberEmail();
  const query = { sort: '-created_date', limit: PAGE };
  const [own, shared] = await Promise.all([
    queryEntity<Row>('Playlist', { q: { owner_email: email }, ...query }),
    // The member's own playlists matter more than this extra lookup.
    queryEntity<Row>('Playlist', {
      q: { collaborator_emails: email },
      ...query,
    }).catch(() => []),
  ]);
  const ids = new Set(own.map(row => row.id));
  return [
    ...own.map(row => toPlaylist(row)),
    ...shared
      .filter(
        row =>
          !ids.has(row.id) &&
          Array.isArray(row.collaborator_emails) &&
          row.collaborator_emails.includes(email),
      )
      .map(row => toPlaylist(row, true)),
  ];
}

export async function createPlaylist(title: string): Promise<MemberPlaylist> {
  const row = await createEntity<Row>('Playlist', {
    name: title,
    description: '',
    owner_email: memberEmail(),
    // The server's default is public, which puts the playlist in everyone's
    // search. The app has no control for that yet, so keep it private.
    is_public: false,
    track_ids: [],
    track_count: 0,
  });
  if (!text(row.id)) throw new Error('The new playlist has no id.');
  return {
    id: String(row.id),
    title,
    trackIds: [],
    shared: false,
    isPrivate: true,
  };
}

export const renamePlaylist = (id: string, title: string) =>
  updateEntity('Playlist', id, { name: title });

export const deletePlaylist = (id: string) => deleteEntity('Playlist', id);

// Changes the track list. The whole list is written each time, so start from
// the server's copy: the website or a collaborator may have changed it.
export async function changePlaylistTracks(
  id: string,
  change: (trackIds: string[]) => string[],
): Promise<string[]> {
  const row = await getEntity<Row>('Playlist', id);
  if (!row) throw new Error('This playlist is no longer available.');
  const before = trackIdsOf(row);
  const after = change(before);
  if (after.join() !== before.join())
    await updateEntity('Playlist', id, {
      track_ids: after,
      track_count: after.length,
    });
  return after;
}

// --- Listening history ------------------------------------------------------

// Base44 dates can come without a time zone; they are UTC.
export function parseServerDate(value: unknown) {
  const date = text(value);
  if (!date) return NaN;
  if (/^\d{4}-\d\d-\d\d$/.test(date)) return Date.parse(date);
  return Date.parse(/(?:z|[+-]\d\d:?\d\d)$/i.test(date) ? date : `${date}Z`);
}

// The latest play of each track in the last 30 days, newest first.
export async function listHistory(): Promise<MemberPlay[]> {
  const rows = await queryEntity<Row>('ListeningHistory', {
    q: { user_email: memberEmail() },
    sort: '-played_at',
    limit: HISTORY_LIMIT,
  });
  const since = Date.now() - HISTORY_DAYS * 24 * 60 * 60 * 1000;
  const plays = new Map<string, MemberPlay>();
  for (const row of rows) {
    const at = parseServerDate(row.played_at);
    if (!text(row.track_id) || !(at >= since)) continue;
    const id = String(row.track_id);
    if (!plays.has(id)) plays.set(id, { track: toTrack(row), at });
  }
  return [...plays.values()].sort((a, b) => b.at - a.at);
}

const playListeners = new Set<(play: MemberPlay) => void>();

export function onPlayRecorded(listener: (play: MemberPlay) => void) {
  playListeners.add(listener);
  return () => {
    playListeners.delete(listener);
  };
}

// Adds a play to the member's "Recently played". Display only: it never
// affects earnings or charts, and must never hold up playback.
export function recordPlay(track: MemberTrack) {
  const email = currentMemberEmail();
  if (!email) return;
  const at = Date.now();
  playListeners.forEach(listener => listener({ track, at }));
  createEntity('ListeningHistory', {
    user_email: email,
    ...trackFields(track),
    played_at: new Date(at).toISOString(),
    duration_listened: 0,
  }).catch(() => {});
}
