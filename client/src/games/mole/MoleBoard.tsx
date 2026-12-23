import { t } from '@lingui/core/macro';
import type { MoleKind } from '@veroplay/shared';
import { useId, useRef } from 'react';
import { Critter, Paws } from './MoleCritter';
import { Button } from '../../components/ui/Button';

/** Who is out of a hole, as far as drawing it goes. */
export interface ShownCritter {
  kind: MoleKind;
  dizzy: boolean;
  hits: number;
  /** Online: who whacked it (index of the player), drawn as a ring of their color. */
  by?: number | null;
}

/** Points floating up from a hole for a moment after a hit. */
export interface MoleFloat {
  id: number;
  hole: number;
  text: string;
  bad: boolean;
  /** Online: the player who scored them, in their color. */
  seat?: number;
}

interface Props {
  holes: readonly (ShownCritter | null)[];
  floats: readonly MoleFloat[];
  onWhack: (hole: number) => void;
  /** Tapping does nothing (the game is over). */
  idle?: boolean;
}

/** The meadow: 3 × 3 holes, each a button. */
export function MoleBoard({ holes, floats, onWhack, idle }: Props) {
  return (
    <div className={idle ? 'mole-meadow idle' : 'mole-meadow'} role="group" aria-label={t`Prato con 9 buche`}>
      {holes.map((c, i) => (
        <Hole key={i} index={i} critter={c} floats={floats} onWhack={onWhack} />
      ))}
    </div>
  );
}

function kindName(kind: MoleKind) {
  switch (kind) {
    case 'mole':
      return t`talpa`;
    case 'gold':
      return t`talpa d'oro`;
    case 'helmet':
      return t`talpa col casco`;
    case 'bunny':
      return t`coniglio`;
  }
}

function Hole({
  index,
  critter,
  floats,
  onWhack,
}: {
  index: number;
  critter: ShownCritter | null;
  floats: readonly MoleFloat[];
  onWhack: (hole: number) => void;
}) {
  const clip = useId();
  // The last one out stays drawn while it sinks back into the hole.
  const last = useRef<ShownCritter | null>(null);
  if (critter) last.current = critter;
  const shown = critter ?? last.current;
  const up = critter !== null;
  const label = up ? t`Buca ${index + 1}: ${kindName(critter.kind)}` : t`Buca ${index + 1}: vuota`;
  return (
    <Button
      className="mole-hole"
      aria-label={label}
      // On press, not on release: a hit must land at once.
      onPointerDown={(e) => {
        e.preventDefault();
        onWhack(index);
      }}
      // Keyboard (Enter or Space on the button).
      onClick={(e) => e.detail === 0 && onWhack(index)}
    >
      <svg viewBox="0 0 100 100" aria-hidden>
        <defs>
          <clipPath id={clip}>
            <rect x="-10" y="-40" width="120" height="120" />
            <ellipse cx="50" cy="80" rx="34" ry="11" />
          </clipPath>
        </defs>
        {up && critter.by != null && (
          <ellipse cx="50" cy="82" rx="46" ry="16.5" className={`mole-ring s${critter.by}`} />
        )}
        <ellipse cx="50" cy="84" rx="44" ry="15" className="mole-mound-dark" />
        <ellipse cx="50" cy="81" rx="42" ry="13.5" className="mole-mound" />
        <ellipse cx="50" cy="80" rx="34" ry="11" fill="#3b2a22" />
        <ellipse cx="50" cy="82" rx="30" ry="7.5" fill="#22170f" />
        {shown && (
          <g clipPath={`url(#${clip})`}>
            <g className={up ? 'mole-body up' : 'mole-body'}>
              <Critter kind={shown.kind} dizzy={shown.dizzy} helmet={shown.hits === 0} />
            </g>
          </g>
        )}
        {/* The front lip of the hole, over the creature. */}
        <path d="M16 80 a34 11 0 0 0 68 0 a34 13 0 0 1 -68 0Z" className="mole-mound-dark" />
        {shown && (
          <g className={up ? 'mole-paws up' : 'mole-paws'}>
            <Paws kind={shown.kind} />
          </g>
        )}
      </svg>
      {floats
        .filter((f) => f.hole === index)
        .map((f) => (
          <span
            key={f.id}
            className={`mole-float${f.bad ? ' bad' : ''}${f.seat === undefined ? '' : ` s${f.seat}`}`}
            aria-hidden
          >
            {f.text}
          </span>
        ))}
    </Button>
  );
}
