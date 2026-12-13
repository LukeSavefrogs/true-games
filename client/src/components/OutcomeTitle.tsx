import type { Outcome } from '@veroplay/shared';
import { Crown, Frown, Handshake } from 'lucide-react';
import type { ReactNode } from 'react';

const ICONS = { win: Crown, loss: Frown, draw: Handshake };
const TEXT: Record<Outcome, string> = { win: 'Hai vinto!', loss: 'Hai perso', draw: 'Parità' };

/** End of game title: a crown, a sad face or a handshake. */
export function OutcomeTitle({ outcome, children }: { outcome: Outcome; children?: ReactNode }) {
  const Icon = ICONS[outcome];
  return (
    <p className={`outcome outcome-${outcome}`}>
      <Icon size={40} className="outcome-icon" />
      <span className="outcome-text">{TEXT[outcome]}</span>
      {children && <span className="outcome-detail">{children}</span>}
    </p>
  );
}
