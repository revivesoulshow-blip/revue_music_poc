import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { devLog } from '../devLog';
import type { CatalogSource } from './catalogTypes';
import { previewCatalogSource } from './previewSource';

const CatalogContext = createContext<CatalogSource>(previewCatalogSource);

export function CatalogProvider({
  source,
  children,
}: {
  source: CatalogSource;
  children: ReactNode;
}) {
  return (
    <CatalogContext.Provider value={source}>{children}</CatalogContext.Provider>
  );
}

export const useCatalogSource = () => useContext(CatalogContext);

export type CatalogLoad<T> =
  | { status: 'loading'; data?: undefined; retry: () => void }
  | { status: 'error'; data?: undefined; retry: () => void }
  | { status: 'ready'; data: T; retry: () => void };

// Loads one piece of the catalogue. `key` names what is loaded: a new key
// loads again; the same key keeps the last answer. `retry` also refreshes:
// what is shown stays until there is something newer.
export function useCatalog<T>(
  key: string,
  load: (source: CatalogSource) => Promise<T>,
): CatalogLoad<T> {
  const source = useCatalogSource();
  const loader = useRef(load);
  loader.current = load;
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{
    key: string;
    source: CatalogSource;
    status: 'loading' | 'error' | 'ready';
    data?: T;
  }>({ key, source, status: 'loading' });
  const retry = useCallback(() => setAttempt(previous => previous + 1), []);

  useEffect(() => {
    let active = true;
    const orShown = (status: 'loading' | 'error') => (previous: typeof state) =>
      previous.key === key &&
      previous.source === source &&
      previous.status === 'ready'
        ? previous
        : { key, source, status };
    setState(orShown('loading'));
    loader
      .current(source)
      .then(data => {
        if (active) setState({ key, source, status: 'ready', data });
      })
      .catch(error => {
        devLog(`Catalogue ${key} failed: ${String(error)}`);
        if (active) setState(orShown('error'));
      });
    return () => {
      active = false;
    };
  }, [key, source, attempt]);

  if (state.key !== key) return { status: 'loading', retry };
  if (state.status === 'ready')
    return { status: 'ready', data: state.data as T, retry };
  return { status: state.status, retry };
}
