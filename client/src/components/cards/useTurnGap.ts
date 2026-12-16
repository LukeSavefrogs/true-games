import { useEffect, useRef, useState } from 'react';
import { TURN_GAP } from './timing';

/** True for TURN_GAP after `turn` changes: the new player waits before moving. */
export function useTurnGap(turn: unknown) {
  const [settling, setSettling] = useState(false);
  const seen = useRef(turn);
  useEffect(() => {
    if (seen.current === turn) return;
    seen.current = turn;
    setSettling(true);
    const timer = setTimeout(() => setSettling(false), TURN_GAP);
    return () => {
      clearTimeout(timer);
      setSettling(false);
    };
  }, [turn]);
  return settling;
}
