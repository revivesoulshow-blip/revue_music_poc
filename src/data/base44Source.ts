import { BASE44 } from '../config';
import {
  clearSession,
  loadSession,
  saveSession,
  type MemberSnapshot,
} from './sessionStore';
import type { RsmTrack, TrackSource } from './types';

// A small REST client for the Base44 platform. It calls the same endpoints as
// the official @base44/sdk (checked against 0.8.65) without the SDK's browser,
// socket and analytics code, which React Native does not need:
//   auth:      POST /apps/{id}/auth/login, /auth/reset-password-request,
//              /auth/change-password; GET /apps/{id}/entities/User/me
//   functions: POST /apps/{id}/functions/{name}

type Base44Record = Record<string, unknown>;

export type Base44User = MemberSnapshot & {
  role?: string;
  _app_role?: string;
  [key: string]: unknown;
};

let authToken: string | null = null;
let cachedMember: MemberSnapshot | undefined;

const api = (path: string) => `${BASE44.apiBase}/${BASE44.appId}${path}`;

const headers = (json = false): Record<string, string> => ({
  'X-App-Id': BASE44.appId,
  ...(json ? { 'Content-Type': 'application/json' } : {}),
  ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
});

async function errorText(res: Response) {
  try {
    const body = await res.json();
    return String(body?.message ?? body?.detail ?? body?.error ?? res.status);
  } catch {
    return String(res.status);
  }
}

export class Base44HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    // The error body of a backend function, which can carry flags such as
    // premium_required.
    readonly body?: Base44Record,
  ) {
    super(message);
    this.name = 'Base44HttpError';
  }
}

export class Base44NetworkError extends Error {
  constructor() {
    super('Could not reach Revive Soul Music. Check your connection and try again.');
    this.name = 'Base44NetworkError';
  }
}

// --- Session expiry ---------------------------------------------------------
// Any signed-in request that answers 401 ends the session: the token is
// cleared and the app returns to sign-in. Requests are never retried with the
// same token (handoff 01, section 2).

type ExpiryListener = () => void;
const expiryListeners = new Set<ExpiryListener>();

export function onSessionExpired(listener: ExpiryListener) {
  expiryListeners.add(listener);
  return () => {
    expiryListeners.delete(listener);
  };
}

async function expireSession() {
  if (!authToken) return;
  await signOutBase44();
  expiryListeners.forEach(listener => listener());
}

async function send(path: string, init: RequestInit = {}) {
  try {
    return await fetch(api(path), init);
  } catch {
    throw new Base44NetworkError();
  }
}

// A signed-in request. A 401 ends the session.
async function authorized(path: string, init: RequestInit = {}) {
  const res = await send(path, {
    ...init,
    headers: { ...headers(init.body !== undefined), ...init.headers },
  });
  if (res.status === 401) {
    await expireSession();
    throw new Base44HttpError(401, 'Your session has ended. Sign in again.');
  }
  return res;
}

// Calls a Base44 backend function, for example getSignedAudioUrl.
export async function invokeBase44Function<T>(name: string, data: object = {}) {
  const res = await authorized(`/functions/${name}`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => undefined)) as Base44Record | undefined;
    throw new Base44HttpError(res.status, String(body?.error ?? res.status), body);
  }
  return (await res.json()) as T;
}

// --- Entities ---------------------------------------------------------------
// The array form of the SDK's list() / filter(): GET /entities/{Entity} with q
// (a JSON filter), sort ("-field" for descending), limit and skip.

export type EntityQuery = {
  q?: Record<string, unknown>;
  sort?: string;
  limit?: number;
  skip?: number;
};

const queryString = (params: Record<string, string | number | undefined>) =>
  Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== '')
    .map(([key, value]) => `${key}=${encodeURIComponent(String(value))}`)
    .join('&');

export async function queryEntity<T = Base44Record>(
  entity: string,
  { q, sort, limit, skip }: EntityQuery = {},
): Promise<T[]> {
  const query = queryString({ q: q ? JSON.stringify(q) : undefined, sort, limit, skip });
  const res = await authorized(`/entities/${entity}${query ? `?${query}` : ''}`);
  if (!res.ok) throw new Base44HttpError(res.status, await errorText(res));
  const body = await res.json();
  // Some list endpoints answer with a page object instead of an array.
  return (Array.isArray(body) ? body : body?.items ?? []) as T[];
}

// One record by id, or undefined when it does not exist, is not visible to
// this member, or the id is malformed (some records hold names in id fields).
export async function getEntity<T = Base44Record>(entity: string, id: string) {
  const res = await authorized(`/entities/${entity}/${encodeURIComponent(id)}`);
  if (res.status === 404 || res.status === 403 || res.status === 400) return undefined;
  if (!res.ok) throw new Base44HttpError(res.status, await errorText(res));
  return (await res.json()) as T;
}

export async function countEntity(entity: string, q?: Record<string, unknown>) {
  const query = queryString({ q: q ? JSON.stringify(q) : undefined });
  const res = await authorized(`/entities/${entity}/count${query ? `?${query}` : ''}`);
  if (!res.ok) throw new Base44HttpError(res.status, await errorText(res));
  const body = await res.json();
  return typeof body === 'number' ? body : Number(body?.count ?? 0);
}

// --- Sign-in ----------------------------------------------------------------

const snapshot = (user: Base44User): MemberSnapshot => ({
  id: String(user.id),
  email: typeof user.email === 'string' ? user.email : undefined,
  full_name: typeof user.full_name === 'string' ? user.full_name : undefined,
  // Only a strict true is Premium (handoff 02, section 1).
  is_premium: user.is_premium === true,
});

async function remember(user: Base44User) {
  cachedMember = snapshot(user);
  if (authToken) await saveSession({ token: authToken, member: cachedMember });
}
export const currentMemberIsPremium = () => cachedMember?.is_premium === true;


export type RestoredSession = { user: Base44User; offline: boolean };

// Restores the saved session at launch and re-reads the member from the
// server. Offline, the last known profile is used so the member stays signed
// in; only a 401 signs them out.
export async function restoreBase44Session(): Promise<RestoredSession | null> {
  const saved = await loadSession().catch(() => null);
  if (!saved) return null;
  authToken = saved.token;
  cachedMember = saved.member;
  try {
    return { user: await fetchMe(), offline: false };
  } catch (error) {
    // A 401 has already cleared the session.
    if (!authToken) return null;
    if (cachedMember) return { user: cachedMember, offline: true };
    // A token saved by an older build has no profile to fall back on. Keep it
    // and let the caller show sign-in; signing in again replaces it.
    throw error;
  }
}

export class InvalidBase44Credentials extends Error {
  constructor() {
    super('Wrong email or password.');
    this.name = 'InvalidBase44Credentials';
  }
}

export class UnverifiedBase44Email extends Error {
  constructor() {
    super('Email not verified.');
    this.name = 'UnverifiedBase44Email';
  }
}

export class Base44SignInError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'Base44SignInError';
  }
}

export async function signInBase44(email: string, password: string): Promise<Base44User> {
  let res: Response;
  try {
    res = await send('/auth/login', {
      method: 'POST',
      headers: headers(true),
      body: JSON.stringify({ email, password }),
    });
  } catch {
    throw new Base44SignInError('Could not connect to the sign-in service. Check your connection and try again.');
  }

  if (!res.ok) {
    const msg = await errorText(res);
    if (/verify your email/i.test(msg)) throw new UnverifiedBase44Email();
    if (/turnstile|captcha/i.test(msg)) {
      throw new Base44SignInError('This sign-in requires a security check. Sign in on the website or contact support.');
    }
    if (res.status === 429) {
      throw new Base44SignInError('Too many sign-in attempts. Wait a moment and try again.');
    }
    if (
      res.status === 401 ||
      (res.status === 400 && /^(invalid|incorrect) email or password[.!]?$/i.test(msg.trim()))
    ) {
      throw new InvalidBase44Credentials();
    }
    throw new Error(`Login failed: ${msg}`);
  }
  const { access_token, user } = (await res.json()) as { access_token?: string; user?: Base44User };
  if (!access_token) throw new Error('Login response had no access token.');
  authToken = access_token;
  const member = user ?? (await fetchMe());
  await remember(member);
  return member;
}

export async function signOutBase44() {
  authToken = null;
  cachedMember = undefined;
  await clearSession();
}

export class Base44RequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'Base44RequestError';
  }
}

// Sends the reset email. The reset itself finishes on revivesoulmusic.com
// (handoff B9). The answer never reveals whether an account exists.
export async function requestBase44PasswordReset(email: string) {
  let res: Response;
  try {
    res = await send('/auth/reset-password-request', {
      method: 'POST',
      headers: headers(true),
      body: JSON.stringify({ email }),
    });
  } catch {
    throw new Base44RequestError('Could not connect. Check your connection and try again.');
  }
  if (res.ok || res.status === 404) return;
  if (res.status === 429) {
    throw new Base44RequestError('Too many requests. Wait a moment and try again.');
  }
  throw new Base44RequestError('Could not send the reset email. Try again in a moment.');
}

export async function changeBase44Password(userId: string, currentPassword: string, newPassword: string) {
  if (!authToken) throw new Error('Sign in again to update your password.');
  // A wrong current password can answer 401 here, so this request does not
  // end the session.
  const response = await send('/auth/change-password', {
    method: 'POST',
    headers: headers(true),
    body: JSON.stringify({
      user_id: userId,
      current_password: currentPassword,
      new_password: newPassword,
    }),
  });
  if (response.status === 401 || response.status === 403) {
    throw new Error('Check your current password or sign in again.');
  }
  if (!response.ok) throw new Error('Could not update your password. Try again.');
}

export async function fetchMe(): Promise<Base44User> {
  const res = await authorized('/entities/User/me');
  if (!res.ok) throw new Base44HttpError(res.status, `Could not load the member profile: ${await errorText(res)}`);
  const user = (await res.json()) as Base44User;
  await remember(user).catch(() => {});
  return user;
}

const pick = (r: Base44Record, keys: string[]) => {
  for (const k of keys) {
    const v = r[k];
    if (typeof v === 'string' && v.length > 0) return v;
  }
  return undefined;
};

// RSM Track records (confirmed 2026-10-27): title, artist_name, album_title,
// cover_image_url (public), duration_seconds, is_premium_only, track_number,
// and audio as a private file in audio_uri (audio_url is empty). Private
// files play through a signed URL; see signTrack().
export function toRsmTrack(r: Base44Record): RsmTrack | null {
  const audioUrl = pick(r, ['audio_url', 'file_url', 'stream_url']) ?? '';
  const audioUri = pick(r, ['audio_uri']);
  if (!audioUrl && !audioUri) return null;
  const duration = r.duration_seconds ?? r.duration;
  return {
    id: String(r.id),
    title: pick(r, ['title', 'name']) ?? 'Untitled',
    artist: pick(r, ['artist_name', 'artist']) ?? 'Revive Soul Music',
    album: pick(r, ['album_title', 'album_name']),
    audioUrl,
    audioUri: audioUrl ? undefined : audioUri,
    artworkUrl: pick(r, ['cover_image_url', 'cover_url', 'artwork_url', 'image_url']),
    durationSec: typeof duration === 'number' ? duration : undefined,
    isPremium: r.is_premium_only === true || r.is_premium === true,
  };
}

// Base44 caps signed URLs at 1 hour; re-sign anything older than 45 minutes.
export const SIGNED_URL_TTL_SEC = 3600;
export const RESIGN_AFTER_MS = 45 * 60_000;

async function signFileUri(fileUri: string): Promise<string> {
  const res = await fetch(api('/integration-endpoints/Core/CreateFileSignedUrl'), {
    method: 'POST',
    headers: headers(true),
    body: JSON.stringify({ file_uri: fileUri, expires_in: SIGNED_URL_TTL_SEC }),
  });
  if (!res.ok) throw new Error(`Could not get a playable link: ${await errorText(res)}`);
  const { signed_url } = (await res.json()) as { signed_url?: string };
  if (!signed_url) throw new Error('Base44 returned no signed link.');
  return signed_url;
}

// Returns the track with a fresh signed URL if it uses a private file.
export async function signTrack(track: RsmTrack): Promise<RsmTrack> {
  if (!track.audioUri) return track;
  return { ...track, audioUrl: await signFileUri(track.audioUri), signedAt: Date.now() };
}

export const needsResign = (t: object) => {
  const { audioUri, signedAt } = t as { audioUri?: unknown; signedAt?: unknown };
  return typeof audioUri === 'string' && (typeof signedAt !== 'number' || Date.now() - signedAt > RESIGN_AFTER_MS);
};

export const hasBase44Session = () => authToken !== null;

async function listEntity(entity: string, query: string) {
  const res = await authorized(`/entities/${entity}?${query}`);
  if (!res.ok) throw new Error(`Base44 ${entity} request failed: ${await errorText(res)}`);
  return (await res.json()) as Base44Record[];
}

export type Base44Fetch = { tracks: RsmTrack[]; records: number; firstRecordKeys: string[] };

// Same query the web app's Browse page uses. Returns the raw record count and
// the first record's field names so unmapped fields are visible in the app.
export async function fetchBase44Tracks(): Promise<Base44Fetch> {
  const records = await listEntity('Track', 'sort=-play_count&limit=50');
  const mapped = records.map(toRsmTrack).filter((t): t is RsmTrack => t !== null);
  return {
    tracks: await Promise.all(mapped.map(signTrack)),
    records: records.length,
    firstRecordKeys: records[0] ? Object.keys(records[0]) : [],
  };
}

export const base44Source: TrackSource = {
  name: 'RSM catalogue (Base44)',
  async getQueue() {
    return (await fetchBase44Tracks()).tracks;
  },
};
