import { Trans } from '@lingui/react/macro';
import { ph, plural, t } from '@lingui/core/macro';
import {
  eliminated,
  type MatchView,
  type Outcome,
  type PlayerId,
  type RoomView,
  type TournamentView,
} from '@veroplay/shared';
import { Eye, Network, Play, RefreshCw, RotateCcw, Trophy } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { EndScreen } from '../components/EndScreen';
import { findOnlineGame } from '../games';
import { tr } from '../i18n';
import { TournamentBracket, watchable } from './Bracket';
import { celebrate } from './confetti';
import { GamePicker, roundName } from './TournamentParts';
import { Button } from '../components/ui/Button';

type Hub = RoomView & { tournament: TournamentView };

/** Code of the match `me` has to play now, if any. */
export function openMatch(tournament: TournamentView | null | undefined, me: PlayerId | null): string | null {
  const match = tournament?.bracket?.flat().find((m) => m.winner === null && m.code && (m.a === me || m.b === me));
  return (me && match?.code) || null;
}

/** A tournament room before the start: the game, its rules and who is missing. */
export function TournamentLobby({
  room,
  me,
  code,
  options,
  invites,
  onGame,
  onStart,
}: {
  room: Hub;
  me: PlayerId;
  code: string;
  /** The rules of the game (only the host can change them). */
  options: ReactNode;
  invites: ReactNode;
  onGame: (gameId: string) => void;
  onStart: () => void;
}) {
  const [picking, setPicking] = useState(false);
  const isHost = room.hostId === me;
  const game = findOnlineGame(room.gameId);
  const missing = room.tournament.size - room.players.length;

  if (picking && isHost) {
    return (
      <div className="card stack tournament-wide">
        <h2>{t`Scegli il gioco`}</h2>
        <GamePicker
          selected={room.gameId}
          onPick={(id) => {
            if (id !== room.gameId) onGame(id);
            setPicking(false);
          }}
        />
      </div>
    );
  }
  return (
    <div className="card stack center">
      <h2 className="with-icon">
        <Trophy size={20} /> {t`Torneo da ${ph({ size: room.tournament.size })} giocatori`}
      </h2>
      {game && (
        <p className="with-icon">
          <game.icon size={18} /> {tr(game.name)}
        </p>
      )}
      {isHost && (
        <Button className="btn" onClick={() => setPicking(true)}>
          <RefreshCw size={18} /> {t`Cambia gioco`}
        </Button>
      )}
      {options}
      {invites}
      {missing > 0 ? (
        <p>
          <Trans>
            Condividi il codice <b>{code}</b> per invitare qualcuno.
          </Trans>{' '}
          {plural(missing, { one: 'Manca # giocatore…', other: 'Mancano # giocatori…' })}
        </p>
      ) : isHost ? (
        <Button className="btn primary" onClick={onStart}>
          <Play size={18} /> {t`Inizia il torneo`}
        </Button>
      ) : (
        <p>{t`In attesa che l'host avvii il torneo…`}</p>
      )}
    </div>
  );
}

/** A tournament under way or over: how you are doing and the bracket. */
export function TournamentBoard({ room, me }: { room: Hub; me: PlayerId | null }) {
  const { tournament } = room;
  const { bracket, outcome, entrants } = tournament;
  const champion = outcome?.winner;
  // Everyone still here celebrates, whoever won.
  useEffect(() => (champion ? celebrate() : undefined), [champion]);
  if (!bracket) return null;
  let status: string | null = null;
  if (outcome) {
    const name = entrants.find((p) => p.id === outcome.winner)?.name ?? '?';
    status = outcome.winner === me ? t`Hai vinto il torneo!` : t`${ph({ name })} vince il torneo!`;
  } else if (me && eliminated(bracket).includes(me)) {
    status = t`Sei fuori dal torneo: puoi seguire il tabellone da qui.`;
  } else if (me && entrants.some((p) => p.id === me)) {
    status = t`In attesa della prossima sfida: si apre da sola.`;
  }
  return (
    <div className="card stack center tournament-wide">
      {status && <h2>{status}</h2>}
      {outcome &&
        (outcome.bonus > 0 ? (
          <p className="muted">{t`Bonus del torneo: +${ph({ bonus: outcome.bonus })} punti`}</p>
        ) : (
          <p className="hint">{t`Niente bonus: chi vince deve aver giocato, in media almeno un minuto a partita.`}</p>
        ))}
      {/* Its place stays between matches, or the bracket would jump. */}
      {!outcome && (
        <p
          className="hint with-icon"
          style={{ visibility: bracket.flat().some((m) => watchable(m, me)) ? undefined : 'hidden' }}
        >
          <Eye size={16} /> {t`Tocca una partita in corso per guardarla.`}
        </p>
      )}
      <TournamentBracket tournament={tournament} me={me} back={`/${me ? 'room' : 'watch'}/${room.code}`} />
    </div>
  );
}

/** Above a match: which round it is. */
export function MatchBanner({ match }: { match: MatchView }) {
  return (
    <p className="hint with-icon match-banner">
      <Trophy size={14} /> {t`Torneo`} · {roundName(match.round, match.rounds)}
    </p>
  );
}

const BracketLink = ({ match }: { match: MatchView }) => (
  <Link to={`/room/${match.tournament}`} className="btn primary">
    <Network size={18} /> {t`Vai al tabellone`}
  </Link>
);

/** A match before its game: waiting for the opponent, or won without playing. */
export function MatchLobby({ match, me }: { match: MatchView; me: PlayerId }) {
  return (
    <div className="card stack center">
      {match.winner ? (
        <>
          <p>
            {match.winner === me
              ? t`Il tuo avversario non c'è: vinci la sfida.`
              : t`Non hai mosso per 5 minuti: hai perso la sfida.`}
          </p>
          <BracketLink match={match} />
        </>
      ) : (
        <>
          <p>{t`In attesa dell'avversario…`}</p>
          <p className="hint">{t`La partita parte da sola. Chi non arriva entro 3 minuti perde la sfida.`}</p>
        </>
      )}
    </div>
  );
}

/** End of a game of a match: who moves on, or that it's played again. */
export function MatchEnd({
  match,
  me,
  outcome,
  detail,
  onBack,
}: {
  match: MatchView;
  me: PlayerId;
  /** Of the game just played: a draw can still decide the match, by lot. */
  outcome: Outcome;
  detail: ReactNode;
  onBack: () => void;
}) {
  const won = match.winner === me;
  const final = match.round === match.rounds - 1;
  const champion = won && final;
  // The winner sees this before the bracket.
  useEffect(() => (champion ? celebrate() : undefined), [champion]);
  if (!match.winner) {
    return (
      <EndScreen
        outcome="draw"
        detail={detail}
        // Leaving now loses the match: "Esci" asks first.
        stay
        rematch={
          <Button className="btn primary" disabled>
            <RotateCcw size={18} /> {t`Si rigioca tra pochi secondi…`}
          </Button>
        }
      />
    );
  }
  const title = won
    ? final
      ? t`Hai vinto il torneo!`
      : t`Passi il turno!`
    : final
      ? t`Hai perso la finale`
      : t`Sei fuori dal torneo`;
  return (
    <EndScreen
      outcome={won ? 'win' : 'loss'}
      title={title}
      detail={detail}
      onBack={onBack}
      rematch={<BracketLink match={match} />}
    >
      {outcome === 'draw' && !match.forfeit && (
        <p className="hint">{t`Troppi pareggi: la sfida è stata decisa a sorte.`}</p>
      )}
    </EndScreen>
  );
}
