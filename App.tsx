import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  DevSettings,
  StatusBar,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { base44AuthGateway } from './src/features/auth/base44AuthGateway';
import { AuthFlow } from './src/features/auth/presentation/AuthFlow';
import { HomeScreen } from './src/screens/HomeScreen';
import { colors } from './src/theme';

type Entry = 'restoring' | 'auth' | 'player';

function App() {
  const [entry, setEntry] = useState<Entry>('restoring');

  useEffect(() => {
    let active = true;
    const finishRestore = (signedIn: boolean) => {
      if (active)
        setEntry(current =>
          current === 'restoring' ? (signedIn ? 'player' : 'auth') : current,
        );
    };
    base44AuthGateway
      .restoreSession()
      .then(finishRestore, () => finishRestore(false));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (__DEV__) {
      DevSettings.addMenuItem('Preview auth screens', () => setEntry('auth'));
      DevSettings.addMenuItem('Open playback prototype', () =>
        setEntry('player'),
      );
    }
  }, []);

  return (
    <SafeAreaProvider style={styles.screen}>
      <StatusBar barStyle="light-content" />
      {entry === 'restoring' && (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primary} />
        </View>
      )}
      {entry === 'auth' && (
        <AuthFlow
          gateway={base44AuthGateway}
          onSignedIn={() => setEntry('player')}
          previewRecovery={__DEV__}
        />
      )}
      {entry === 'player' && <HomeScreen />}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.background },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});

export default App;
