import { plural, ph, t } from '@lingui/core/macro';
import type { PlayerId } from '@veroplay/shared';
import { Check } from 'lucide-react';
import { findGame, type GameUi } from '../games';
import { tr } from '../i18n';
import { Button } from '../components/ui/Button';

export interface MarathonPlayer {
  id: PlayerId;
  name: string;
}

/** "Partita 2 di 3" and the score of the series, e.g. "Anna 1 – 0 Bea". */
export function MarathonScore({
  length,
  game,
  players,
  wins,
}: {
  length: number;
  /** Index of the game being played (or the next one); past the end once over. */
  game: number;
  players: MarathonPlayer[];
  wins: Record<PlayerId, number>;
}) {
  const [a, b] = players;
  return (
    <div className="marathon-score" role="status">
      <span className="marathon-step">
        {game < length ? t`Partita ${ph({ n: game + 1 })} di ${ph({ total: length })}` : t`Maratona conclusa`}
      </span>
      {a && b && (
        <span className="marathon-series">
          <span>{a.name}</span>
          <b>
            {wins[a.id] ?? 0} – {wins[b.id] ?? 0}
          </b>
          <span>{b.name}</span>
        </span>
      )}
    </div>
  );
}

/** The drafted games in order, with how each one went. */
export function MarathonQueue({
  picks,
  results,
  name,
  playing,
  over,
}: {
  picks: readonly string[];
  results: readonly (PlayerId | null)[];
  name: (id: PlayerId) => string;
  /** The game at `results.length` is being played now. */
  playing?: boolean;
  /** Ended early: the games left are not played. */
  over?: boolean;
}) {
  return (
    <ol className="marathon-queue">
      {picks.map((id, i) => {
        const game = findGame(id);
        const played = i < results.length;
        const winner = results[i];
        const state = played
          ? winner
            ? t`Vince ${ph({ name: name(winner) })}`
            : t`Pareggio`
          : over
            ? t`Non giocata`
            : i === results.length && playing
              ? t`In corso`
              : t`Da giocare`;
        const current = !played && !over && i === results.length;
        return (
          <li key={id} className={played ? 'played' : current ? 'current' : over ? 'skipped' : ''}>
            <span className="marathon-num">{played ? <Check size={14} /> : i + 1}</span>
            {game && <game.icon size={18} />}
            <span className="marathon-game">{game ? tr(game.name) : id}</span>
            <span className="marathon-state">{state}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** The catalog to draft from: a tap adds a game to the queue, in your turn. */
export function MarathonDraft({
  games,
  picks,
  length,
  picker,
  you,
  canPick,
  onPick,
}: {
  games: GameUi[];
  picks: readonly string[];
  length: number;
  /** Who picks now, or null while waiting for the other player. */
  picker: string | null;
  /** The picker is the player on this screen (online). */
  you?: boolean;
  canPick: boolean;
  onPick: (id: string) => void;
}) {
  const left = length - picks.length;
  return (
    <div className="card stack marathon-draft">
      <h2>{t`Scelta dei giochi`}</h2>
      <p className="muted">
        {you
          ? t`Tocca a te scegliere un gioco.`
          : picker
            ? canPick
              ? t`Tocca a ${ph({ name: picker })} scegliere un gioco.`
              : t`${ph({ name: picker })} sta scegliendo un gioco…`
            : t`In attesa dell'avversario…`}{' '}
        {plural(left, { one: 'Manca # gioco.', other: 'Mancano # giochi.' })}
      </p>
      <div className="marathon-pick-grid">
        {games.map((g) => {
          const index = picks.indexOf(g.id);
          return (
            <Button
              key={g.id}
              className={index >= 0 ? 'marathon-pick picked' : 'marathon-pick'}
              disabled={!canPick || index >= 0}
              onClick={() => onPick(g.id)}
            >
              <img src={g.art} alt="" loading="lazy" />
              <span>{tr(g.name)}</span>
              {index >= 0 && <span className="marathon-badge">{index + 1}</span>}
            </Button>
          );
        })}
      </div>
    </div>
  );
}
