import { t, ph } from '@lingui/core/macro';
import { HABANERO_KINDS, habaneroCanDeclare, type HabaneroKind } from '@veroplay/shared';
import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { Window } from '../../components/Dialog';
import { CardBack, CardFace, cardName, CloseCard } from './HabaneroCard';
import { Button } from '../../components/ui/Button';

export interface PickTarget {
  seat: number;
  name: string;
  color: string;
  /** Cards in hand. */
  cards: number;
}

interface Props {
  /** The card being played: Hand in the Pot also asks which card to name. */
  kind: 'flame' | 'hand';
  targets: PickTarget[];
  /** Opponent already chosen (e.g. the card was dropped on them). */
  first: number | null;
  /** Cards the chosen opponent will have to draw (High Flame). */
  draws: number;
  onPick: (target: number, declared?: HabaneroKind) => void;
  onClose: () => void;
}

/** Popup to choose an opponent, then (Hand in the Pot) the card to ask for. */
export function HabaneroPick({ kind, targets, first, draws, onPick, onClose }: Props) {
  const only = targets.length === 1 ? targets[0].seat : null;
  const [seat, setSeat] = useState<number | null>(kind === 'hand' ? (first ?? only) : null);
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
          <h3>{t`Which card do you ask ${ph({ name: target.name })} for?`}</h3>
          <div className="hb-pick-cards">
            {HABANERO_KINDS.map((k) => (
              <Button
                key={k}
                disabled={!habaneroCanDeclare(k)}
                title={habaneroCanDeclare(k) ? undefined : t`Nobody can hold a Habanero in their hand`}
                onClick={() => onPick(target.seat, k)}
              >
                <CardFace kind={k} compact />
              </Button>
            ))}
          </div>
          {only === null && (
            <Button className="btn" onClick={() => setSeat(null)}>
              <ArrowLeft size={18} /> {t`Change opponent`}
            </Button>
          )}
        </>
      ) : (
        <>
          <h3>{kind === 'flame' ? t`Who has to draw ${ph({ n: draws })} cards?` : t`Who do you ask for a card?`}</h3>
          <div className="hb-pick-players">
            {targets.map((p) => (
              <Button
                key={p.seat}
                className="btn hb-victim"
                style={{ ['--seat' as string]: p.color }}
                onClick={() => (kind === 'hand' ? setSeat(p.seat) : onPick(p.seat))}
              >
                <span>{p.name}</span>
                <b className="hb-count">
                  <CardBack className="hb-mini" /> {p.cards}
                </b>
              </Button>
            ))}
          </div>
        </>
      )}
    </Window>
  );
}
