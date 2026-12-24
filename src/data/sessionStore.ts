import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Keychain from 'react-native-keychain';

// The member's Base44 access token lives in the iOS Keychain / Android
// Keystore, never in AsyncStorage. A small profile snapshot is stored with it
// so the app can open offline with the right name. Membership is never saved.
const SERVICE = 'com.revivesoulmusic.base44-session';
const ACCOUNT = 'base44';
// Builds 1–6 kept the token here in plain AsyncStorage.
const LEGACY_TOKEN_KEY = 'rsm.base44Token.v1';
// Test builds 1–9 kept a log of what was played.
const LEGACY_PLAY_LOG_KEY = 'rsm.sessionLog.v1';
// Goes away with the app, while iOS keeps the Keychain entry (see loadSession).
const INSTALLED_KEY = 'rsm.installed.v1';

// What the member searched for. It is personal, so it goes with the session.
export const RECENT_SEARCHES_KEY = 'rsm.search.recents.v1';

export type MemberSnapshot = {
  id: string;
  email?: string;
  full_name?: string;
  created_date?: string;
  avatar_url?: string;
};

export type StoredSession = { token: string; member?: MemberSnapshot };
// `marked`: INSTALLED_KEY was written too. Builds 1–11 did not do that.
type SavedEntry = StoredSession & { marked?: boolean };

const options = {
  service: SERVICE,
  // Readable while the phone is locked after the first unlock, so background
  // playback can still request audio links. Never synced to other devices.
  accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

// One change at a time, so a save that is still running cannot put the token
// back after sign-out has deleted it.
let lastChange: Promise<unknown> = Promise.resolve();
function inTurn(change: () => Promise<void>) {
  const result = lastChange.then(change);
  lastChange = result.catch(() => {});
  return result;
}

const write = (entry: Partial<SavedEntry>) =>
  Keychain.setGenericPassword(ACCOUNT, JSON.stringify(entry), options);

export const saveSession = (session: StoredSession) =>
  inTurn(async () => {
    const marked = await AsyncStorage.setItem(INSTALLED_KEY, 'true').then(
      () => true,
      () => false,
    );
    await write({ ...session, marked });
  });

// Everything about the member that this phone keeps. Fails when the token
// could be neither deleted nor overwritten.
export const clearSession = () =>
  inTurn(async () => {
    await Promise.all([
      AsyncStorage.removeItem(LEGACY_TOKEN_KEY).catch(() => {}),
      AsyncStorage.removeItem(RECENT_SEARCHES_KEY).catch(() => {}),
    ]);
    try {
      await Keychain.resetGenericPassword({ service: SERVICE });
    } catch {
      await write({});
    }
  });

// Whether the app was deleted and installed again since the token was saved.
// Entries from builds that wrote no marker count as an upgrade.
async function isReinstalled(entry: SavedEntry) {
  if (!entry.marked) return false;
  const marker = await AsyncStorage.getItem(INSTALLED_KEY).catch(
    () => 'unknown',
  );
  return marker === null;
}

export async function loadSession(): Promise<StoredSession | null> {
  AsyncStorage.removeItem(LEGACY_PLAY_LOG_KEY).catch(() => {});
  const saved = await Keychain.getGenericPassword({ service: SERVICE }).catch(
    () => false as const,
  );
  if (saved) {
    try {
      const entry = JSON.parse(saved.password) as SavedEntry;
      if (
        typeof entry.token === 'string' &&
        entry.token &&
        !(await isReinstalled(entry))
      )
        return { token: entry.token, member: entry.member };
    } catch {}
    await clearSession().catch(() => {});
    return null;
  }

  // Move a token left by an earlier build into the Keychain, then delete it.
  const legacy = await AsyncStorage.getItem(LEGACY_TOKEN_KEY).catch(() => null);
  if (!legacy) return null;
  await saveSession({ token: legacy });
  await AsyncStorage.removeItem(LEGACY_TOKEN_KEY).catch(() => {});
  return { token: legacy };
}
