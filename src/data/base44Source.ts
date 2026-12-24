import { BASE44, FEATURES } from '../config';
import {
  clearSession,
  loadSession,
  saveSession,
  type MemberSnapshot,
} from './sessionStore';

// A small REST client for the Base44 platform. It calls the same endpoints as
// the official @base44/sdk (checked against 0.8.65) without the SDK's browser,
// socket and analytics code, which React Native does not need:
//   auth:      POST /apps/{id}/auth/login, /auth/reset-password-request,
//              /auth/change-password, /auth/verify-otp, /auth/resend-otp;
//              GET /apps/{id}/entities/User/me
//   functions: POST /apps/{id}/functions/{name}
//   profile:   PUT /apps/{id}/entities/User/me;
//              POST /apps/{id}/integration-endpoints/Core/UploadFile

type Base44Record = Record<string, unknown>;

export type Base44User = MemberSnapshot & {
  role?: string;
  _app_role?: string;
  [key: string]: unknown;
};

let authToken: string | null = null;
let cachedMember: MemberSnapshot | undefined;

// Changes with every sign-in and sign-out, so an answer that belongs to an
// earlier member is never used for the next one.
let session: object = {};
export const currentSession = () => session;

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

async function expireSession(asked: object) {
  // A late answer to an earlier member's request says nothing about this one.
  if (!authToken || asked !== session) return;
  await endBase44Session();
  expiryListeners.forEach(listener => listener());
}

export class ReadOnlyBuildError extends Error {
  constructor() {
    super('This is switched off in the testing build.');
    this.name = 'ReadOnlyBuildError';
  }
}

// Everything the app sends goes through send(), so this covers every feature,
// including ones added later: only reads and these calls get out. RSM allows
// sign-in and email verification on production.
const READ_ONLY_POSTS = [
  '/auth/login',
  '/auth/verify-otp',
  '/auth/resend-otp',
  '/functions/getSubscriptionStatus',
];

function blockedByReadOnly(path: string, init: RequestInit) {
  const method = (init.method ?? 'GET').toUpperCase();
  return (
    FEATURES.readOnly &&
    method !== 'GET' &&
    !(method === 'POST' && READ_ONLY_POSTS.includes(path))
  );
}

// Android sets no time limit of its own, so a dead connection would otherwise
// never answer. fetch settles once the whole body is in, so this covers it all.
const TIMEOUT_MS = 20_000;
// For photo uploads and for account deletion, which waits for Stripe.
export const LONG_TIMEOUT_MS = 120_000;

async function send(path: string, init: RequestInit = {}, timeoutMs = TIMEOUT_MS) {
  if (blockedByReadOnly(path, init)) throw new ReadOnlyBuildError();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(api(path), { ...init, signal: controller.signal });
  } catch {
    throw new Base44NetworkError();
  } finally {
    clearTimeout(timer);
  }
}

// A signed-in request. A 401 ends the session.
async function authorized(path: string, init: RequestInit = {}, timeoutMs?: number) {
  const asked = session;
  const res = await send(
    path,
    {
      ...init,
      headers: { ...headers(typeof init.body === 'string'), ...init.headers },
    },
    timeoutMs,
  );
  if (res.status === 401) {
    await expireSession(asked);
    throw new Base44HttpError(401, 'Your session has ended. Sign in again.');
  }
  return res;
}

// Calls a Base44 backend function, for example getSignedAudioUrl.
export async function invokeBase44Function<T>(name: string, data: object = {}, timeoutMs?: number) {
  const res = await authorized(
    `/functions/${name}`,
    { method: 'POST', body: JSON.stringify(data) },
    timeoutMs,
  );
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

// Writes are limited to the member's own rows (handoff 05). Track, Album,
// Artist and the subscription and payout entities are never written.
export type MemberEntity = 'Like' | 'Playlist' | 'ListeningHistory';

async function write<T>(path: string, method: 'POST' | 'PUT' | 'DELETE', data?: object) {
  const res = await authorized(path, {
    method,
    ...(data ? { body: JSON.stringify(data) } : {}),
  });
  if (!res.ok) throw new Base44HttpError(res.status, await errorText(res));
  return (await res.json().catch(() => ({}))) as T;
}

export const createEntity = <T = Base44Record>(entity: MemberEntity, data: object) =>
  write<T>(`/entities/${entity}`, 'POST', data);

export const updateEntity = <T = Base44Record>(entity: MemberEntity, id: string, data: object) =>
  write<T>(`/entities/${entity}/${encodeURIComponent(id)}`, 'PUT', data);

// Deleting a row that is already gone counts as done.
export async function deleteEntity(entity: MemberEntity, id: string) {
  try {
    await write(`/entities/${entity}/${encodeURIComponent(id)}`, 'DELETE');
  } catch (error) {
    if (!(error instanceof Base44HttpError && error.status === 404)) throw error;
  }
}

// --- Sign-in ----------------------------------------------------------------

const snapshot = (user: Base44User): MemberSnapshot => ({
  id: String(user.id),
  email: typeof user.email === 'string' ? user.email : undefined,
  full_name: typeof user.full_name === 'string' ? user.full_name : undefined,
  created_date: typeof user.created_date === 'string' ? user.created_date : undefined,
  avatar_url: typeof user.avatar_url === 'string' ? user.avatar_url : undefined,
});

// Keeps the profile, unless the session that asked for it has ended.
async function remember(user: Base44User, asked: object) {
  if (asked !== session) return;
  cachedMember = snapshot(user);
  if (authToken) await saveSession({ token: authToken, member: cachedMember });
}

export const currentMemberEmail = () => cachedMember?.email;

export type RestoredSession = { user: Base44User; offline: boolean };

// Restores the saved session at launch and re-reads the member from the
// server. Offline, the last known profile is used so the member stays signed
// in; only a 401 signs them out.
export async function restoreBase44Session(): Promise<RestoredSession | null> {
  const saved = await loadSession().catch(() => null);
  if (!saved) return null;
  session = {};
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
  session = {};
  authToken = access_token;
  const signedIn = session;
  const member = user ?? (await fetchMe());
  // The password was accepted, so a phone that cannot save the token still
  // signs in, until the app is closed. Nothing older may stay saved either.
  await remember(member, signedIn).catch(() => clearSession().catch(() => {}));
  return member;
}

function forgetSession() {
  session = {};
  authToken = null;
  cachedMember = undefined;
}

// The member signs out. If the phone cannot delete the saved token this fails
// and the member stays signed in: otherwise the next launch would open the
// account again without a password.
export async function signOutBase44() {
  const before = { session, authToken, cachedMember };
  forgetSession();
  const signedOut = session;
  try {
    await clearSession();
  } catch (error) {
    if (session === signedOut) ({ session, authToken, cachedMember } = before);
    throw error;
  }
}

// The server has ended the session or deleted the account. The token no longer
// works, so this always succeeds.
export async function endBase44Session() {
  forgetSession();
  await clearSession().catch(() => {});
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

// --- Email verification (decision D2) ----------------------------------------

async function sendVerification(path: string, body: object) {
  let res: Response;
  try {
    res = await send(path, {
      method: 'POST',
      headers: headers(true),
      body: JSON.stringify(body),
    });
  } catch {
    throw new Base44RequestError('Could not connect. Check your connection and try again.');
  }
  if (res.status === 429) {
    throw new Base44RequestError('Too many attempts. Wait a moment and try again.');
  }
  return res;
}

// Returns whether the code was accepted. A wrong, expired or used-up code all
// get the same answer, and the app does not try to tell them apart. The token
// in the answer is not used: RSM's supported path is to sign in afterwards.
export async function verifyBase44Email(email: string, code: string) {
  const res = await sendVerification('/auth/verify-otp', { email, otp_code: code });
  if (res.ok) return true;
  if (res.status >= 500) {
    throw new Base44RequestError('Could not check the code. Try again in a moment.');
  }
  return false;
}

// Sends a new code, which also resets the five attempts. The answer is the
// same whether or not an account is waiting for one.
export async function resendBase44Code(email: string) {
  const res = await sendVerification('/auth/resend-otp', { email });
  if (!res.ok) {
    throw new Base44RequestError('Could not send the code. Try again in a moment.');
  }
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
  const asked = session;
  const res = await authorized('/entities/User/me');
  if (!res.ok) throw new Base44HttpError(res.status, `Could not load the member profile: ${await errorText(res)}`);
  const user = (await res.json()) as Base44User;
  await remember(user, asked).catch(() => {});
  return user;
}

// Changes the member's own profile fields. Base44 ignores changes to id,
// email, full_name and role here (handoff 01, section 7).
export async function updateMe(data: { avatar_url: string }): Promise<Base44User> {
  const asked = session;
  const res = await authorized('/entities/User/me', {
    method: 'PUT',
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Base44HttpError(res.status, await errorText(res));
  const user = (await res.json()) as Base44User;
  await remember(user, asked).catch(() => {});
  return user;
}

// Uploads a file from the phone and returns its public link.
export async function uploadFile(file: { uri: string; type: string; name: string }) {
  const form = new FormData();
  // React Native reads the file from its uri.
  form.append('file', file as unknown as Blob);
  const path = '/integration-endpoints/Core/UploadFile';
  // fetch sets the multipart Content-Type itself, with the boundary.
  const res = await authorized(path, { method: 'POST', body: form }, LONG_TIMEOUT_MS);
  if (!res.ok) throw new Base44HttpError(res.status, await errorText(res));
  const { file_url: url } = (await res.json()) as { file_url?: unknown };
  if (typeof url !== 'string' || !url) throw new Error('The upload returned no link.');
  return url;
}
