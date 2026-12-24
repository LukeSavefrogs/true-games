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
          <ArrowLeft size={18} /> {t`Giochi`}
        </Link>
      </div>
      <h1 className="with-icon">
        <Network size={30} /> {t`Torneo`}
      </h1>
      <p className="muted">{t`Sfide uno contro uno a eliminazione diretta, online: chi perde esce, chi vince va avanti fino alla finale.`}</p>

      <div className="tournament-setup">
        <section ref={picker} className="card stack">
          <h2>{t`Scegli il gioco`}</h2>
          {gameMissing && !gameId && <p className="error">{t`Prima scegli il gioco.`}</p>}
          <GamePicker selected={gameId} onPick={setGameId} />
        </section>

        <div className="tournament-side">
          <section className="card stack">
            <h2>{t`Quanti giocatori?`}</h2>
            <Choice
              label={t`Quanti giocatori?`}
              options={TOURNAMENT_SIZES.map((n) => ({ value: n, label: n }))}
              value={size}
              onChange={setSize}
            />
            <ul className="marathon-rules">
              <li>{t`Il tabellone è a sorte: due giocatori saltano il primo turno.`}</li>
              <li>{t`In caso di pareggio si rigioca; dopo 3 pareggi decide la sorte.`}</li>
              <li>
                {t`Ogni partita dà i suoi punti, e chi vince il torneo guadagna un bonus: +${ph({ bonus6: TOURNAMENT_BONUS[6] })} con 6 giocatori, +${ph({ bonus14: TOURNAMENT_BONUS[14] })} con 14, se le sue partite durano in media almeno un minuto.`}
              </li>
            </ul>
          </section>

          <OnlinePlay create={create} missing={gameId ? null : { text: t`Prima scegli il gioco.`, show: showGames }} />
        </div>
      </div>
    </div>
  );
}
