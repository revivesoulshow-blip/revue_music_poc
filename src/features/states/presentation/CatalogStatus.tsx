import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import type { CatalogLoad } from '../../../catalog/CatalogProvider';
import { colors } from '../../../theme';
import { StatePanel } from './StatePanel';

// Shows a catalogue load: a spinner, a retry panel, a not-found panel, or the
// content once it has arrived.
export function CatalogStatus<T>({
  load,
  missing,
  children,
}: {
  load: CatalogLoad<T | undefined>;
  missing: { title: string; message: string };
  children: (data: T) => ReactNode;
}) {
  if (load.status === 'loading')
    return (
      <View
        accessible
        accessibilityLabel="Loading"
        accessibilityState={{ busy: true }}
        style={styles.box}
      >
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  if (load.status === 'error')
    return (
      <StatePanel
        icon={require('../assets/refresh.png')}
        title="Couldn’t load this page"
        message="Check your connection and try again."
        action={{ title: 'Try again', run: load.retry, primary: true }}
        style={styles.box}
      />
    );
  if (load.data === undefined)
    return (
      <StatePanel
        icon={require('../assets/music.png')}
        title={missing.title}
        message={missing.message}
        style={styles.box}
      />
    );
  return <>{children(load.data)}</>;
}

const styles = StyleSheet.create({
  box: { paddingHorizontal: 32, paddingVertical: 72, alignItems: 'center' },
});
