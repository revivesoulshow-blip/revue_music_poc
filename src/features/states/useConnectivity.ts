import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useNetInfo } from '@react-native-community/netinfo';
import NetInfo from '../../netInfo';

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
