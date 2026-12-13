import type { MessageDescriptor } from '@lingui/core';
import { msg } from '@lingui/core/macro';
import type { Outcome } from '@veroplay/shared';
import { Crown, Frown, Handshake } from 'lucide-react';
import type { ReactNode } from 'react';
import { tr } from '../i18n';

const ICONS = { win: Crown, loss: Frown, draw: Handshake };
const TEXT: Record<Outcome, MessageDescriptor> = { win: msg`Hai vinto!`, loss: msg`Hai perso`, draw: msg`Parità` };

/** End of game title: a crown, a sad face or a handshake. */
export function OutcomeTitle({ outcome, children }: { outcome: Outcome; children?: ReactNode }) {
  const Icon = ICONS[outcome];
  return (
    <p className={`outcome outcome-${outcome}`}>
      <Icon size={40} className="outcome-icon" />
      <span className="outcome-text">{tr(TEXT[outcome])}</span>
      {children && <span className="outcome-detail">{children}</span>}
    </p>
  );
}
