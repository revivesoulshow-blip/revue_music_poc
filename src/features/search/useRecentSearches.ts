import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import { sampleRecents } from './searchCatalog';

const storageKey = 'rsm.search.recents.v1';

export function useRecentSearches() {
  const [recent, setRecent] = useState(sampleRecents);
  const [loaded, setLoaded] = useState(false);
  const changed = useRef(false);

  useEffect(() => {
    let active = true;
    async function restore() {
      try {
        const saved = await AsyncStorage.getItem(storageKey);
        if (!active || !saved || changed.current) return;
        const entries: unknown = JSON.parse(saved);
        if (
          Array.isArray(entries) &&
          entries.every(entry => typeof entry === 'string')
        ) {
          setRecent(entries.slice(0, 5));
        }
      } catch {
        // The in-memory list is still usable when storage is unavailable.
      } finally {
        if (active) setLoaded(true);
      }
    }
    restore();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (loaded && changed.current) {
      AsyncStorage.setItem(storageKey, JSON.stringify(recent)).catch(() => {});
    }
  }, [loaded, recent]);

  function remember(query: string) {
    const value = query.trim();
    if (!value) return;
    changed.current = true;
    setRecent(previous =>
      [
        value,
        ...previous.filter(item => item.toLowerCase() !== value.toLowerCase()),
      ].slice(0, 5),
    );
  }

  function clear() {
    changed.current = true;
    setRecent([]);
  }

  return { recent, remember, clear };
}
