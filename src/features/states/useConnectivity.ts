import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import NetInfo, { useNetInfo } from '@react-native-community/netinfo';

// Use the system's network status without making any background probe requests.
NetInfo.configure({ reachabilityShouldRun: () => false });

export function useConnectivity() {
  const { isConnected } = useNetInfo();
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') NetInfo.refresh().catch(() => {});
    });
    return () => subscription.remove();
  }, []);

  const refresh = useCallback(async () => {
    setChecking(true);
    try {
      return (await NetInfo.refresh()).isConnected === true;
    } catch {
      return false;
    } finally {
      setChecking(false);
    }
  }, []);

  return { offline: isConnected === false, checking, refresh };
}
