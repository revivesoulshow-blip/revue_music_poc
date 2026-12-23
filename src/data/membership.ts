import { currentSession, fetchMe, invokeBase44Function } from './base44Source';
import { parseServerDate } from './memberLibrary';

// What the member may play, and the billing message to show them. Both come
// from getSubscriptionStatus (RSM's membership contract of 22 December 2026).
//
// The answer only shapes what the app shows and asks for: the server decides
// on every audio request. It lives in memory and is never saved, so an old
// Crown membership cannot come back when the app is reopened.

// 'unknown' covers "not asked yet", errors and an expired Crown. The app then
// asks for the track as usual and leaves the decision to the server.
export type Access = 'crown' | 'free' | 'unknown';

type SubscriptionStatus = {
  resolution?: unknown;
  billingUnverified?: unknown;
  providerManaged?: unknown;
  message?: unknown;
  entitlement?: {
    full_track_playback?: unknown;
    designation_readable?: unknown;
    crown_expires_at?: unknown;
  } | null;
};

export type BillingNotice = {
  message: string;
  // Billing could not be confirmed, so the member may need RSM's help.
  contactSupport: boolean;
};

type Known = { access: Access; until?: number; session: object };

// Checked at least this often while the app is open and Crown has an end date.
// Longer timers overflow on both platforms.
const MAX_TIMER_MS = 24 * 60 * 60_000;

let known: Known | undefined;
let expiry: ReturnType<typeof setTimeout> | undefined;
let running:
  | { session: object; answer: Promise<BillingNotice | undefined> }
  | undefined;
const listeners = new Set<() => void>();

export function onAccessChanged(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function currentAccess(): Access {
  if (!known || known.session !== currentSession()) return 'unknown';
  if (known.until !== undefined && Date.now() >= known.until) return 'unknown';
  return known.access;
}

// When the member's Crown ends, if the server gave an end date.
export const crownEndsAt = () =>
  currentAccess() === 'crown' ? known?.until : undefined;

function setAccess(next: Known) {
  known = next;
  clearTimeout(expiry);
  if (next.until !== undefined && next.until > Date.now()) watchExpiry(next);
  listeners.forEach(listener => listener());
}

function watchExpiry(current: Known) {
  const left = current.until! - Date.now();
  expiry = setTimeout(() => {
    if (known !== current || current.session !== currentSession()) return;
    if (Date.now() < current.until!) return watchExpiry(current);
    listeners.forEach(listener => listener());
    refreshMembership().catch(() => {});
  }, Math.min(Math.max(left, 0), MAX_TIMER_MS));
}

async function readAccess(
  status: SubscriptionStatus,
): Promise<{ access: Access; until?: number }> {
  const { entitlement } = status;
  // RSM's backend does not send the entitlement yet. Only then does the member
  // record decide, read fresh from the server.
  if (entitlement === undefined || entitlement === null)
    return {
      access: (await fetchMe()).is_premium === true ? 'crown' : 'free',
    };
  if (entitlement.full_track_playback === true) {
    if (entitlement.crown_expires_at == null) return { access: 'crown' };
    const until = parseServerDate(entitlement.crown_expires_at);
    // An end date the app cannot read must not turn into Crown without one.
    return Number.isNaN(until)
      ? { access: 'unknown' }
      : { access: 'crown', until };
  }
  return {
    access:
      entitlement.full_track_playback === false &&
      entitlement.designation_readable !== false
        ? 'free'
        : 'unknown',
  };
}

// Re-reads the membership. Requests made at the same time share one call.
export function refreshMembership(): Promise<BillingNotice | undefined> {
  const session = currentSession();
  if (running?.session === session) return running.answer;
  const answer = (async () => {
    try {
      const status = await invokeBase44Function<SubscriptionStatus>(
        'getSubscriptionStatus',
      );
      const access = await readAccess(status);
      if (session === currentSession()) setAccess({ ...access, session });
      return billingNotice(status);
    } catch (error) {
      // Never keep Crown after a failed check.
      if (session === currentSession())
        setAccess({ access: 'unknown', session });
      throw error;
    } finally {
      if (running?.session === session) running = undefined;
    }
  })();
  running = { session, answer };
  return answer;
}

// The server treated the member as not having Crown, whatever the app had
// remembered. Its answer wins, and the membership is read again.
export function crownRefused() {
  if (currentAccess() !== 'crown') return;
  setAccess({ access: 'unknown', session: currentSession() });
  refreshMembership().catch(() => {});
}

// The app shows no prices, renewal dates or cancel controls. The only billing
// information taken is the message RSM wants members to see when billing could
// not be confirmed or is handled by an app store.
function billingNotice(status: SubscriptionStatus): BillingNotice | undefined {
  const unconfirmed =
    status.billingUnverified === true ||
    status.resolution === 'manual' ||
    status.resolution === 'unverifiable';
  const storeManaged =
    status.providerManaged === true || status.resolution === 'provider_managed';
  if (!unconfirmed && !storeManaged) return undefined;

  const message =
    typeof status.message === 'string' ? status.message.trim() : '';
  return {
    message:
      message ||
      (unconfirmed
        ? 'We couldn’t confirm your billing details.'
        : 'Your membership is managed by the app store you joined through.'),
    contactSupport: unconfirmed,
  };
}
