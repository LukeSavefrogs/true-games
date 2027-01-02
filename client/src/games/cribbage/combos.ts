import { t, ph } from '@lingui/core/macro';
import type { CribbageCombo } from '@veroplay/shared';

/** Name of a combination, e.g. "Run of 4". */
export function comboName(c: Pick<CribbageCombo, 'kind' | 'cards'>): string {
  switch (c.kind) {
    case 'fifteen':
      return t`Fifteen`;
    case 'thirtyone':
      return t`Thirty-one`;
    case 'pair':
      return t({ message: 'Pair', context: 'cards' });
    case 'three':
      return t`Three of a kind`;
    case 'four':
      return t`Four of a kind`;
    case 'run':
      return t`Run of ${ph({ n: c.cards.length })}`;
    case 'flush':
      return t`Flush`;
    case 'nobs':
      return t`His Nobs`;
  }
}
