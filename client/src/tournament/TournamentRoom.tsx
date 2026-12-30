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
        <h2>{t`Choose the game`}</h2>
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
        <Trophy size={20} /> {t`Tournament for ${ph({ size: room.tournament.size })} players`}
      </h2>
      {game && (
        <p className="with-icon">
          <game.icon size={18} /> {tr(game.name)}
        </p>
      )}
      {isHost && (
        <Button className="btn" onClick={() => setPicking(true)}>
          <RefreshCw size={18} /> {t`Change game`}
        </Button>
      )}
      {options}
      {invites}
      {missing > 0 ? (
        <p>
          <Trans>
            Share the code <b>{code}</b> to invite someone.
          </Trans>{' '}
          {plural(missing, { one: '# more player needed…', other: '# more players needed…' })}
        </p>
      ) : isHost ? (
        <Button className="btn primary" onClick={onStart}>
          <Play size={18} /> {t`Start the tournament`}
        </Button>
      ) : (
        <p>{t`Waiting for the host to start the tournament…`}</p>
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
    status = outcome.winner === me ? t`You won the tournament!` : t`${ph({ name })} wins the tournament!`;
  } else if (me && (eliminated(bracket).includes(me) || tournament.quit.includes(me))) {
    status = t`You're out of the tournament: you can follow the bracket from here.`;
  } else if (me && entrants.some((p) => p.id === me)) {
    status = t`Waiting for your next match: it opens by itself.`;
  }
  return (
    <div className="card stack center tournament-wide">
      {status && <h2>{status}</h2>}
      {outcome &&
        (outcome.bonus > 0 ? (
          <p className="muted">{t`Tournament bonus: +${ph({ bonus: outcome.bonus })} points`}</p>
        ) : (
          <p className="hint">{t`No bonus: the winner must have played, at least a minute per game on average.`}</p>
        ))}
      {/* Its place stays between matches, or the bracket would jump. */}
      {!outcome && (
        <p
          className="hint with-icon"
          style={{ visibility: bracket.flat().some((m) => watchable(m, me)) ? undefined : 'hidden' }}
        >
          <Eye size={16} /> {t`Tap a match in progress to watch it.`}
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
      <Trophy size={14} /> {t`Tournament`} · {roundName(match.round, match.rounds)}
    </p>
  );
}

const BracketLink = ({ match }: { match: MatchView }) => (
  <Link to={`/room/${match.tournament}`} className="btn primary">
    <Network size={18} /> {t`Go to the bracket`}
  </Link>
);

/** A match before its game: waiting for the opponent, or won without playing. */
export function MatchLobby({ match, me }: { match: MatchView; me: PlayerId }) {
  return (
    <div className="card stack center">
      {match.winner ? (
        <>
          <p>
            {!match.forfeit
              ? // Without a game nor a forfeit: the game failed, and the server drew lots.
                match.winner === me
                ? t`The game had a problem and the match was decided at random: you win.`
                : t`The game had a problem and the match was decided at random: you lose.`
              : match.winner === me
                ? t`Your opponent isn't here: you win the match.`
                : t`You didn't move for 5 minutes: you lost the match.`}
          </p>
          <BracketLink match={match} />
        </>
      ) : (
        <>
          <p>{t`Waiting for the opponent…`}</p>
          <p className="hint">{t`The game starts by itself. Whoever doesn't arrive within 3 minutes loses the match.`}</p>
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
            <RotateCcw size={18} /> {t`Playing again in a few seconds…`}
          </Button>
        }
      />
    );
  }
  const title = won
    ? final
      ? t`You won the tournament!`
      : t`You go through!`
    : final
      ? t`You lost the final`
      : t`You're out of the tournament`;
  return (
    <EndScreen
      outcome={won ? 'win' : 'loss'}
      title={title}
      detail={detail}
      onBack={onBack}
      rematch={<BracketLink match={match} />}
    >
      {outcome === 'draw' && !match.forfeit && (
        <p className="hint">{t`Too many draws: the match was decided at random.`}</p>
      )}
    </EndScreen>
  );
}
