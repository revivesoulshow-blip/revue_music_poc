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

const options = {
  service: SERVICE,
  // Readable while the phone is locked after the first unlock, so background
  // playback can still request audio links. Never synced to other devices.
  accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

export async function saveSession(session: StoredSession) {
  await Keychain.setGenericPassword(ACCOUNT, JSON.stringify(session), options);
}

// Everything about the member that this phone keeps.
export async function clearSession() {
  await Promise.all([
    Keychain.resetGenericPassword({ service: SERVICE }).catch(() => false),
    AsyncStorage.removeItem(LEGACY_TOKEN_KEY).catch(() => {}),
    AsyncStorage.removeItem(RECENT_SEARCHES_KEY).catch(() => {}),
  ]);
}

export async function loadSession(): Promise<StoredSession | null> {
  AsyncStorage.removeItem(LEGACY_PLAY_LOG_KEY).catch(() => {});
  const saved = await Keychain.getGenericPassword({ service: SERVICE }).catch(
    () => false as const,
  );
  if (saved) {
    try {
      const session = JSON.parse(saved.password) as StoredSession;
      if (typeof session.token === 'string' && session.token) return session;
    } catch {}
    await clearSession();
    return null;
  }

  // Move a token left by an earlier build into the Keychain, then delete it.
  const legacy = await AsyncStorage.getItem(LEGACY_TOKEN_KEY).catch(() => null);
  if (!legacy) return null;
  await saveSession({ token: legacy });
  await AsyncStorage.removeItem(LEGACY_TOKEN_KEY).catch(() => {});
  return { token: legacy };
}
