import { ph, t } from '@lingui/core/macro';
import { TOURNAMENT_BONUS, TOURNAMENT_SIZES, type TournamentSize } from '@veroplay/shared';
import { ArrowLeft, Network } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Choice } from '../components/ui/Choice';
import { OnlinePlay } from '../components/OnlinePlay';
import { leaveIdleRoom } from '../net/activeGame';
import { request } from '../net/socket';
import { GamePicker } from './TournamentParts';

/** Tournament setup: the game and how many players; the rules are chosen in the room. */
export function TournamentPage() {
  const [gameId, setGameId] = useState<string | null>(null);
  // Asked for a room without a game: said over the games, until one is chosen.
  const [gameMissing, setGameMissing] = useState(false);
  const picker = useRef<HTMLElement>(null);
  const [size, setSize] = useState<TournamentSize>(6);

  useEffect(leaveIdleRoom, []);

  const create = (name: string) =>
    request((s) => s.emitWithAck('room:create', { gameId: gameId ?? '', name, tournament: { size } }));

  /** Takes the player to the first game to choose. */
  function showGames() {
    setGameMissing(true);
    picker.current?.scrollIntoView();
    picker.current?.querySelector('button')?.focus();
  }

  return (
    <div className="form-page tournament-page">
      <div className="room-head">
        <Link to="/games" className="back">
          <ArrowLeft size={18} /> {t`Games`}
        </Link>
      </div>
      <h1 className="with-icon">
        <Network size={30} /> {t`Tournament`}
      </h1>
      <p className="muted">{t`Online one-on-one knockout matches: lose and you're out, win and you go on, up to the final.`}</p>

      <div className="tournament-setup">
        <section ref={picker} className="card stack">
          <h2>{t`Choose the game`}</h2>
          {gameMissing && !gameId && <p className="error">{t`Choose the game first.`}</p>}
          <GamePicker selected={gameId} onPick={setGameId} />
        </section>

        <div className="tournament-side">
          <section className="card stack">
            <h2>{t`How many players?`}</h2>
            <Choice
              label={t`How many players?`}
              options={TOURNAMENT_SIZES.map((n) => ({ value: n, label: n }))}
              value={size}
              onChange={setSize}
            />
            <ul className="marathon-rules">
              <li>{t`The bracket is drawn at random: two players skip the first round.`}</li>
              <li>{t`A draw is played again; after 3 draws, the match is decided at random.`}</li>
              <li>
                {t`Every game gives its points, and the winner of the tournament earns a bonus: +${ph({ bonus6: TOURNAMENT_BONUS[6] })} with 6 players, +${ph({ bonus14: TOURNAMENT_BONUS[14] })} with 14, if their games last at least a minute on average.`}
              </li>
            </ul>
          </section>

          <OnlinePlay create={create} missing={gameId ? null : { text: t`Choose the game first.`, show: showGames }} />
        </div>
      </div>
    </div>
  );
}
