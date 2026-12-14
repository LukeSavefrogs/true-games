import type { ReactNode } from 'react';
import { useMarathon } from './context';

/** Back to a local game's setup (players, rules): hidden in a marathon, which uses the standard ones. */
export function SetupButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  if (useMarathon()) return null;
  return (
    <button className="btn" onClick={onClick}>
      {children}
    </button>
  );
}
