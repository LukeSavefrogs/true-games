import type { MessageDescriptor } from '@lingui/core';
import { msg } from '@lingui/core/macro';
import type { Outcome } from '@veroplay/shared';
import { Crown, Frown, Handshake } from 'lucide-react';
import type { ReactNode } from 'react';
import { tr } from '../i18n';

const ICONS = { win: Crown, loss: Frown, draw: Handshake };
const TEXT: Record<Outcome, MessageDescriptor> = { win: msg`Hai vinto!`, loss: msg`Hai perso`, draw: msg`Parità` };

/**
 * End of game title: a crown, a sad face or a handshake. `title` replaces the
 * text, e.g. "Vince Giocatore 1!" on the same device, where there is no "you".
 */
export const outcomeText = (outcome: Outcome) => tr(TEXT[outcome]);

export function OutcomeIcon({ outcome, size }: { outcome: Outcome; size: number }) {
  const Icon = ICONS[outcome];
  return <Icon size={size} />;
}

export function OutcomeTitle({ outcome, title, children }: { outcome: Outcome; title?: string; children?: ReactNode }) {
  const Icon = ICONS[outcome];
  return (
    <p className={`outcome outcome-${outcome}`}>
      <Icon size={48} className="outcome-icon" />
      <span className="outcome-text">{title ?? tr(TEXT[outcome])}</span>
      {children && <span className="outcome-detail">{children}</span>}
    </p>
  );
}
