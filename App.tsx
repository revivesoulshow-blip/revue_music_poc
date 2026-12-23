import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import { AppState, DevSettings, StatusBar, StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { AuthMember } from './src/features/auth/authGateway';
import {
  base44AuthGateway,
  toMember,
} from './src/features/auth/base44AuthGateway';
import { AuthFlow } from './src/features/auth/presentation/AuthFlow';
import { BrowseHomeScreen } from './src/features/home/presentation/BrowseHomeScreen';
import { CataloguePlaybackProvider } from './src/features/player/CataloguePlayback';
import { LaunchScreen } from './src/features/launch/presentation/LaunchScreen';
import type { PlayerDesignPreview } from './src/features/player/presentation/PremiumPreview';
import { LiveLibraryProvider } from './src/features/library/LiveLibrary';
import { LocalLibraryProvider } from './src/features/library/LocalLibrary';
import { CatalogProvider } from './src/catalog/CatalogProvider';
import { createLiveCatalog } from './src/catalog/liveCatalog';
import { previewCatalogSource } from './src/catalog/previewSource';
import { HomeScreen as PlaybackPrototype } from './src/screens/HomeScreen';
import { colors } from './src/theme';
import { Toast, ToastProvider } from './src/components/Toast';
import {
  changeBase44Password,
  onSessionExpired,
  signOutBase44,
} from './src/data/base44Source';
import { deleteAccount, forgetMemberOnPhone } from './src/data/accountDeletion';
import { FEATURES } from './src/config';
import {
  currentAccess,
  onAccessChanged,
  type Access,
} from './src/data/membership';
import { saveMemberPhoto, type PhotoFile } from './src/data/memberPhoto';
import { resetPlaybackSession } from './src/player/setup';
import {
  previewMember,
  type MembershipState,
} from './src/features/profile/profileModel';

type Entry =
  | { screen: 'restoring' | 'prototype' }
  | { screen: 'auth'; notice?: string }
  | {
      screen: 'home';
      member: AuthMember;
      membershipPreview?: MembershipState;
      playerPreview?: { mode: PlayerDesignPreview };
    };

const MEMBERSHIP: Record<Access, MembershipState> = {
  crown: 'premium',
  free: 'standard',
  unknown: 'unknown',
};

function App() {
  const access = useSyncExternalStore(onAccessChanged, currentAccess);
  const [entry, setEntry] = useState<Entry>({ screen: 'restoring' });

  useEffect(() => {
    let active = true;
    const finishRestore = (member: AuthMember | null) => {
      if (!active) return;
      setEntry(current => {
        if (current.screen !== 'restoring') return current;
        return member ? { screen: 'home', member } : { screen: 'auth' };
      });
    };
    base44AuthGateway
      .restoreSession()
      .then(finishRestore, () => finishRestore(null));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (__DEV__) {
      DevSettings.addMenuItem('Preview auth screens', () =>
        setEntry({ screen: 'auth' }),
      );
      DevSettings.addMenuItem('Preview Home (Standard)', () =>
        setEntry({
          screen: 'home',
          member: previewMember,
          membershipPreview: 'standard',
        }),
      );
      DevSettings.addMenuItem('Preview Home (Premium)', () =>
        setEntry({
          screen: 'home',
          member: previewMember,
          membershipPreview: 'premium',
        }),
      );
      const openPlayerPreview = (mode: PlayerDesignPreview) =>
        setEntry({
          screen: 'home',
          member: previewMember,
          membershipPreview: 'standard',
          playerPreview: { mode },
        });
      DevSettings.addMenuItem('Preview Premium track UI', () =>
        openPlayerPreview('playing'),
      );
      DevSettings.addMenuItem('Preview ended sheet', () =>
        openPlayerPreview('ended'),
      );
      DevSettings.addMenuItem('Open playback prototype', () =>
        setEntry({ screen: 'prototype' }),
      );
    }
  }, []);

  // A 401 from any signed-in request ends the session. Local library data on
  // the phone is kept.
  useEffect(
    () =>
      onSessionExpired(() => {
        resetPlaybackSession().catch(() => {});
        setEntry({
          screen: 'auth',
          notice: 'Your session has ended. Sign in again to continue.',
        });
      }),
    [],
  );

  // Re-read membership when the app comes back to the foreground, so a
  // membership change shows without signing in again (handoff 02).
  const signedIn = entry.screen === 'home' && !entry.membershipPreview;
  const showMember = useCallback((member: AuthMember) => {
    setEntry(current =>
      current.screen === 'home' &&
      !current.membershipPreview &&
      current.member.id === member.id
        ? { ...current, member }
        : current,
    );
  }, []);
  const refreshMember = useCallback(
    async () => showMember(await base44AuthGateway.refreshMember()),
    [showMember],
  );
  const changePhoto = useCallback(
    async (photo: PhotoFile) =>
      showMember(toMember(await saveMemberPhoto(photo))),
    [showMember],
  );
  useEffect(() => {
    if (!signedIn) return;
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') refreshMember().catch(() => {});
    });
    return () => subscription.remove();
  }, [signedIn, refreshMember]);

  const memberId = entry.screen === 'home' ? entry.member.id : undefined;
  // Signed-in members browse the live catalogue; the dev-menu previews keep
  // the design's sample catalogue. A new sign-in starts with an empty cache.
  const catalog = useMemo(
    () => (signedIn && memberId ? createLiveCatalog() : previewCatalogSource),
    [signedIn, memberId],
  );

  // Signed-in members use their own library; the previews use a sample one.
  const LibraryProvider = signedIn ? LiveLibraryProvider : LocalLibraryProvider;

  async function signOut() {
    if (entry.screen === 'home' && !entry.membershipPreview)
      await signOutBase44();
    await resetPlaybackSession().catch(() => {});
    setEntry({ screen: 'auth' });
  }

  // Only a confirmed deletion signs the member out.
  async function removeAccount() {
    await deleteAccount();
    await Promise.allSettled([signOutBase44(), resetPlaybackSession()]);
    await forgetMemberOnPhone().catch(() => {});
    setEntry({ screen: 'auth', notice: 'Your account has been deleted.' });
  }

  return (
    <SafeAreaProvider style={styles.screen}>
      <StatusBar barStyle="light-content" />
      {entry.screen === 'restoring' && <LaunchScreen />}
      {entry.screen === 'auth' && (
        <ToastProvider>
          <AuthFlow
            gateway={base44AuthGateway}
            onSignedIn={member => setEntry({ screen: 'home', member })}
            notice={entry.notice}
          />
          <Toast bottom={48} />
        </ToastProvider>
      )}
      {entry.screen === 'home' && (
        <ToastProvider>
          <CatalogProvider source={catalog}>
            <LibraryProvider key={memberId}>
              <CataloguePlaybackProvider>
                <BrowseHomeScreen
                  member={entry.member}
                  membership={entry.membershipPreview ?? MEMBERSHIP[access]}
                  playerPreview={entry.playerPreview}
                  onSignOut={signOut}
                  onDeleteAccount={
                    signedIn && FEATURES.accountDeletion
                      ? removeAccount
                      : undefined
                  }
                  onRefreshMember={signedIn ? refreshMember : undefined}
                  onChangePhoto={signedIn ? changePhoto : undefined}
                  onChangePassword={
                    memberId
                      ? (current, next) =>
                          changeBase44Password(memberId, current, next)
                      : undefined
                  }
                />
              </CataloguePlaybackProvider>
            </LibraryProvider>
          </CatalogProvider>
        </ToastProvider>
      )}
      {entry.screen === 'prototype' && <PlaybackPrototype />}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.background },
});

export default App;
