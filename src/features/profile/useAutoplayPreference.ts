import { useEffect, useRef, useState } from 'react';
import { isAutoplayOn, saveAutoplay } from '../../player/autoplay';
import { removeAutoplayTracks } from '../../player/cataloguePlayback';

export function useAutoplayPreference() {
  const [value, setValue] = useState(true);
  const edited = useRef(false);
  const pendingWrite = useRef(Promise.resolve());
  useEffect(() => {
    let mounted = true;
    isAutoplayOn().then(on => {
      if (mounted && !edited.current) setValue(on);
    });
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
        .then(() => saveAutoplay(valueNext))
        .then(() => (valueNext ? undefined : removeAutoplayTracks()))
        .catch(() => {});
    },
  };
}
