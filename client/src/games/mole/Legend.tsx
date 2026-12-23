import { t } from '@lingui/core/macro';
import type { MoleKind } from '@veroplay/shared';
import { useId } from 'react';
import { Critter, Paws } from './MoleCritter';

/** Who lives in the meadow, and what each is worth. */
export function Legend() {
  // Unique per copy: the rules can show one while the page shows another.
  const id = useId();
  const items: { kind: MoleKind; name: string; what: string }[] = [
    { kind: 'mole', name: t`Talpa`, what: '+1' },
    { kind: 'gold', name: t`Talpa d'oro`, what: t`+3, scappa presto` },
    { kind: 'helmet', name: t`Col casco`, what: t`2 colpi, +2` },
    { kind: 'bunny', name: t`Coniglio`, what: t`non colpirlo!` },
  ];
  return (
    <>
      <p className="hint mole-legend-title">{t`Chi c'è nel prato`}</p>
      <ul className="mole-legend">
        {items.map(({ kind, name, what }) => (
          <li key={kind}>
            <svg viewBox="10 0 80 100" aria-hidden>
              <ellipse cx="50" cy="81" rx="40" ry="12" className="mole-mound" />
              <ellipse cx="50" cy="80" rx="34" ry="11" fill="#3b2a22" />
              <clipPath id={`${id}-${kind}`}>
                <rect x="0" y="-20" width="100" height="100" />
              </clipPath>
              <g clipPath={`url(#${id}-${kind})`}>
                <Critter kind={kind} dizzy={false} helmet />
              </g>
              <path d="M16 80 a34 11 0 0 0 68 0 a34 13 0 0 1 -68 0Z" className="mole-mound-dark" />
              <Paws kind={kind} />
            </svg>
            <b>{name}</b>
            <span>{what}</span>
          </li>
        ))}
      </ul>
    </>
  );
}
