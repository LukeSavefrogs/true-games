import { useEffect, useState } from 'react';

/** `on`, turning true only `ms` after it does (false again at once). */
export function useHeld(on: boolean, ms: number) {
  const [held, setHeld] = useState(on);
  useEffect(() => {
    if (!on || ms <= 0) {
      setHeld(on);
      return;
    }
    const timer = setTimeout(() => setHeld(true), ms);
    return () => clearTimeout(timer);
  }, [on, ms]);
  return on && (held || ms <= 0);
}
