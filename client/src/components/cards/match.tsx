import { t, ph } from '@lingui/core/macro';
import { MATCH_WINS, matchRound, matchWinner, type MatchProgress } from '@veroplay/shared';
import { useEffect, useState } from 'react';
import { useEndDetails } from '../endDetails';
import './match.css';
import { useSaved } from '../../games/saveLocal';

/** A side of a "best of 3" match: a player or a team. */
export interface MatchSide {
  name: string;
  color: string;
}

/**
 * Shows a summary when a hand (or deal) ends; tap to hide it. `key` changes
 * with each finished hand (null before the first). When the game is over the
 * result comes first, and its "Dettagli" button opens the last summary.
 * `showCurrent` false skips a summary already there (e.g. joining mid-game).
 */
export function useHandSummary(key: string | null, showCurrent: boolean, over: boolean) {
  // Saved, so a reload doesn't show again a summary already closed.
  const [seen, setSeen] = useSaved<string | null>('summary-seen', showCurrent ? null : key);
  const [details, setDetails] = useState(false);
  useEffect(() => {
    if (!over) setDetails(false);
  }, [over]);
  // A new game (e.g. a rematch) starts with no hand played: forget the summaries seen, as its keys start over.
  useEffect(() => {
    if (key === null) setSeen(null);
  }, [key]);
  useEndDetails(over && key !== null ? () => setDetails(true) : null);
  return {
    open: over ? details : key !== null && key !== seen,
    close: () => {
      setSeen(key);
      setDetails(false);
    },
  };
}

/** Summary of a match: changes with each finished hand. */
export const matchKey = (m: MatchProgress | undefined) => (m && m.hands.length > 0 ? String(m.hands.length) : null);

/** Hand being played and hands won by each side. */
export function MatchBar({ match, sides }: { match: MatchProgress; sides: MatchSide[] }) {
  return (
    <div className="match-bar">
      <span className="muted">
        {matchWinner(match) === null ? t`Mano ${ph({ round: matchRound(match) })} · al meglio di 3` : t`Al meglio di 3`}
      </span>
      {sides.map((side, i) => (
        <span key={i} className="match-side" style={{ ['--c' as string]: side.color }}>
          {side.name}
          <span className="match-dots" aria-label={t`Mani vinte: ${ph({ n: match.wins[i] })}`}>
            {Array.from({ length: MATCH_WINS }, (_, k) => (
              <i key={k} className={k < match.wins[i] ? 'won' : ''} />
            ))}
          </span>
        </span>
      ))}
    </div>
  );
}

interface DialogProps {
  match: MatchProgress;
  sides: MatchSide[];
  /** How a hand is won and scored. */
  hint: string;
  onClose: () => void;
}

/** End of a hand: the score of each hand and the hands won. */
export function MatchDialog({ match, sides, hint, onClose }: DialogProps) {
  const done = matchWinner(match) !== null;
  const last = match.hands.length;
  const lastHand = match.hands[last - 1];
  return (
    <div className="match-overlay" role="dialog" aria-modal aria-label={t`Fine mano ${ph({ round: last })}`}>
      <div className="card match-summary stack">
        <h2>{done ? t`Fine partita` : t`Fine mano ${ph({ round: last })}`}</h2>
        {!done && (
          <p className="match-outcome">
            {lastHand.winner === null
              ? t`Mano pari: non conta per nessuno.`
              : t`Mano a ${ph({ name: sides[lastHand.winner].name })}.`}
          </p>
        )}
        <table>
          <thead>
            <tr>
              <th />
              {sides.map((side, i) => (
                <th key={i} style={{ color: side.color }}>
                  {side.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {match.hands.map((hand, h) => (
              <tr key={h}>
                <th scope="row">{t`Mano ${ph({ round: h + 1 })}`}</th>
                {hand.scores.map((score, i) => (
                  <td key={i} className={hand.winner === i ? 'won' : ''}>
                    {score}
                  </td>
                ))}
              </tr>
            ))}
            <tr className="match-total">
              <th scope="row">{t`Mani vinte`}</th>
              {match.wins.map((w, i) => (
                <td key={i}>
                  <b>{w}</b>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
        <p className="hint">
          {hint} {t`Vince la partita chi vince per primo ${ph({ n: MATCH_WINS })} mani; una mano pari non conta.`}
        </p>
        <button className="btn primary" onClick={onClose} autoFocus>
          {done ? t`Chiudi` : t`Continua`}
        </button>
      </div>
    </div>
  );
}
