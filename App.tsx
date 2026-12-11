import { useEffect, useState } from 'react';
import { DevSettings, StatusBar, StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { AuthMember } from './src/features/auth/authGateway';
import { base44AuthGateway } from './src/features/auth/base44AuthGateway';
import { AuthFlow } from './src/features/auth/presentation/AuthFlow';
import { BrowseHomeScreen } from './src/features/home/presentation/BrowseHomeScreen';
import { LaunchScreen } from './src/features/launch/presentation/LaunchScreen';
import type { PlayerDesignPreview } from './src/features/player/presentation/PremiumPreview';
import { LocalLibraryProvider } from './src/features/library/LocalLibrary';
import { HomeScreen as PlaybackPrototype } from './src/screens/HomeScreen';
import { colors } from './src/theme';
import { Toast, ToastProvider } from './src/components/Toast';
import { changeBase44Password, signOutBase44 } from './src/data/base44Source';
import { resetPlaybackSession } from './src/player/setup';
import {
  previewMember,
  type MembershipState,
} from './src/features/profile/profileModel';

type Entry =
  | { screen: 'restoring' | 'auth' | 'prototype' }
  | {
      screen: 'home';
      member: AuthMember;
      membershipPreview?: MembershipState;
      playerPreview?: { mode: PlayerDesignPreview };
    };

function App() {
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

  const memberId = entry.screen === 'home' ? entry.member.id : undefined;

  async function signOut() {
    if (entry.screen === 'home' && !entry.membershipPreview)
      await signOutBase44();
    await resetPlaybackSession().catch(() => {});
    setEntry({ screen: 'auth' });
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
            previewRecovery={__DEV__}
          />
          <Toast bottom={48} />
        </ToastProvider>
      )}
      {entry.screen === 'home' && (
        <ToastProvider>
          <LocalLibraryProvider>
            <BrowseHomeScreen
              member={entry.member}
              membership={entry.membershipPreview ?? 'unknown'}
              playerPreview={entry.playerPreview}
              onSignOut={signOut}
              onChangePassword={
                memberId
                  ? (current, next) =>
                      changeBase44Password(memberId, current, next)
                  : undefined
              }
            />
          </LocalLibraryProvider>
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
