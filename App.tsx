import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  DevSettings,
  StatusBar,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { AuthMember } from './src/features/auth/authGateway';
import { base44AuthGateway } from './src/features/auth/base44AuthGateway';
import { AuthFlow } from './src/features/auth/presentation/AuthFlow';
import { BrowseHomeScreen } from './src/features/home/presentation/BrowseHomeScreen';
import { LocalLibraryProvider } from './src/features/library/LocalLibrary';
import { HomeScreen as PlaybackPrototype } from './src/screens/HomeScreen';
import { colors } from './src/theme';

type Entry =
  | { screen: 'restoring' | 'auth' | 'prototype' }
  | { screen: 'home'; member: AuthMember; premiumPreview?: boolean };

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
        setEntry({ screen: 'home', member: { firstName: 'Grace' } }),
      );
      DevSettings.addMenuItem('Preview Home (Premium)', () =>
        setEntry({
          screen: 'home',
          member: { firstName: 'Grace' },
          premiumPreview: true,
        }),
      );
      DevSettings.addMenuItem('Open playback prototype', () =>
        setEntry({ screen: 'prototype' }),
      );
    }
  }, []);

  return (
    <SafeAreaProvider style={styles.screen}>
      <StatusBar barStyle="light-content" />
      {entry.screen === 'restoring' && (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primary} />
        </View>
      )}
      {entry.screen === 'auth' && (
        <AuthFlow
          gateway={base44AuthGateway}
          onSignedIn={member => setEntry({ screen: 'home', member })}
          previewRecovery={__DEV__}
        />
      )}
      {entry.screen === 'home' && (
        <LocalLibraryProvider>
          <BrowseHomeScreen
            firstName={entry.member.firstName}
            premium={entry.premiumPreview}
          />
        </LocalLibraryProvider>
      )}
      {entry.screen === 'prototype' && <PlaybackPrototype />}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.background },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});

export default App;
