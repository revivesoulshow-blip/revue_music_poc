import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';

const key = 'rsm.profile.autoplay.v1';

export function useAutoplayPreference() {
  const [value, setValue] = useState(true);
  const edited = useRef(false);
  const pendingWrite = useRef(Promise.resolve());
  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(key)
      .then(saved => {
        if (mounted && !edited.current && saved !== null)
          setValue(saved === 'true');
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  return {
    value,
    set(valueNext: boolean) {
      edited.current = true;
      setValue(valueNext);
      pendingWrite.current = pendingWrite.current
        .then(() => AsyncStorage.setItem(key, String(valueNext)))
        .catch(() => {});
    },
  };
}
