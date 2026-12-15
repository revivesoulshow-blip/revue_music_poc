import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { sessionLog } from '../player/sessionLog';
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
// loads again; the same key keeps the last answer.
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
    status: 'loading' | 'error' | 'ready';
    data?: T;
  }>({ key, status: 'loading' });
  const retry = useCallback(() => setAttempt(previous => previous + 1), []);

  useEffect(() => {
    let active = true;
    setState(previous =>
      previous.key === key && previous.status === 'ready'
        ? previous
        : { key, status: 'loading' },
    );
    loader
      .current(source)
      .then(data => {
        if (active) setState({ key, status: 'ready', data });
      })
      .catch(error => {
        sessionLog.add('error', `Catalogue ${key} failed: ${String(error)}`);
        if (active) setState({ key, status: 'error' });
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
