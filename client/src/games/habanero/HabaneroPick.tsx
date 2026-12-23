import { t, ph } from '@lingui/core/macro';
import { HABANERO_KINDS, habaneroCanDeclare, type HabaneroKind } from '@veroplay/shared';
import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { Window } from '../../components/Dialog';
import { CardBack, CardFace, cardName, CloseCard } from './HabaneroCard';

export interface PickTarget {
  seat: number;
  name: string;
  color: string;
  /** Cards in hand. */
  cards: number;
}

interface Props {
  /** The card being played: Mano in pentola also asks which card to name. */
  kind: 'fiamma' | 'mano';
  targets: PickTarget[];
  /** Opponent already chosen (e.g. the card was dropped on them). */
  first: number | null;
  /** Cards the chosen opponent will have to draw (Fiamma Alta). */
  draws: number;
  onPick: (target: number, declared?: HabaneroKind) => void;
  onClose: () => void;
}

/** Popup to choose an opponent, then (Mano in pentola) the card to ask for. */
export function HabaneroPick({ kind, targets, first, draws, onPick, onClose }: Props) {
  const only = targets.length === 1 ? targets[0].seat : null;
  const [seat, setSeat] = useState<number | null>(kind === 'mano' ? (first ?? only) : null);
  const target = targets.find((p) => p.seat === seat);

  return (
    <Window
      label={cardName(kind)}
      className="hb-detail hb-pick"
      backdropClassName="hb-detail-layer"
      onClose={onClose}
      head={<CloseCard />}
    >
      {target ? (
        <>
          <h3>{t`Quale carta chiedi a ${ph({ name: target.name })}?`}</h3>
          <div className="hb-pick-cards">
            {HABANERO_KINDS.map((k) => (
              <button
                key={k}
                type="button"
                disabled={!habaneroCanDeclare(k)}
                title={habaneroCanDeclare(k) ? undefined : t`Nessuno può avere un Habanero in mano`}
                onClick={() => onPick(target.seat, k)}
              >
                <CardFace kind={k} compact />
              </button>
            ))}
          </div>
          {only === null && (
            <button type="button" className="btn" onClick={() => setSeat(null)}>
              <ArrowLeft size={18} /> {t`Cambia avversario`}
            </button>
          )}
        </>
      ) : (
        <>
          <h3>{kind === 'fiamma' ? t`Chi deve pescare ${ph({ n: draws })} carte?` : t`A chi chiedi una carta?`}</h3>
          <div className="hb-pick-players">
            {targets.map((p) => (
              <button
                key={p.seat}
                type="button"
                className="btn hb-victim"
                style={{ ['--seat' as string]: p.color }}
                onClick={() => (kind === 'mano' ? setSeat(p.seat) : onPick(p.seat))}
              >
                <span>{p.name}</span>
                <b className="hb-count">
                  <CardBack className="hb-mini" /> {p.cards}
                </b>
              </button>
            ))}
          </div>
        </>
      )}
    </Window>
  );
}
