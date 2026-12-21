import { Trans } from '@lingui/react/macro';
import { t, plural, ph } from '@lingui/core/macro';
import { getGame, hasWinner } from '@veroplay/shared';
import { ArrowLeft, Check, Crown, Eye, LogOut, Share2, Trophy, Tv } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Avatar } from '../components/Avatar';
import { ConnectionNotice } from '../components/ConnectionNotice';
import { useBackGuard } from '../components/backGuard';
import { PlayerTitle } from '../components/PlayerTitle';
import { GameLength } from '../components/GameClock';
import { GameOptionsForm } from '../components/GameOptionsForm';
import { LeaveGameDialog } from '../components/LeaveGameDialog';
import { NameForm } from '../components/NameForm';
import { EndScreen } from '../components/EndScreen';
import { RematchStatus } from '../components/RematchStatus';
import { ErrorState } from '../components/ErrorState';
import { RoomInvites } from '../components/RoomInvites';
import { ReactionBubble, ReactionPicker } from '../components/Reactions';
import { RulesButton } from '../components/RulesButton';
import { SuspendedGuard } from '../components/SuspendedGuard';
import { findOnlineGame } from '../games';
import { preloadGame } from '../games/lazyGame';
import { listNames, tr } from '../i18n';
import { MarathonBanner, MarathonEnd, MarathonLobby } from '../marathon/MarathonRoom';
import { useAccount } from '../net/account';
import { socket } from '../net/socket';
import { currentActiveGame, currentAwayGame, leaveGame, leaveIdleRoom, setActiveGame } from '../net/activeGame';
import { getName } from '../net/storage';
import { useRoom } from '../net/useRoom';
import {
  MatchBanner,
  MatchEnd,
  MatchLobby,
  openMatch,
  TournamentBoard,
  TournamentLobby,
} from '../tournament/TournamentRoom';
import Door from '~icons/noto/door';

export function RoomPage() {
  const { code = '' } = useParams();
  const account = useAccount();
  const [guestName, setName] = useState(getName());
  const navigate = useNavigate();
  // Decided on arrival only: switching the wrapper later (e.g. once the game
  // starts and becomes the active one) would remount the room mid-game.
  const rejoining = useMemo(
    () => [currentActiveGame()?.code, currentAwayGame()?.code].includes(code.toUpperCase()),
    [code],
  );
  if (account === undefined) return null;
  // With an account the server always uses the username.
  const name = account ? account.username : guestName;
  if (!name) return <NameForm onDone={setName} cta={t`Entra nella stanza`} />;
  // Guests can pick another name, e.g. if theirs belongs to an account.
  const room = (
    <Room
      key={code.toUpperCase()}
      code={code.toUpperCase()}
      name={name}
      changeName={account ? undefined : () => setName('')}
    />
  );
  // Going back to your game in progress asks nothing.
  if (rejoining) return room;
  // Playing online ends the single-player games left halfway, once confirmed.
  return (
    <SuspendedGuard key={code} onCancel={() => navigate('/games')}>
      {room}
    </SuspendedGuard>
  );
}

function Room({ code, name, changeName }: { code: string; name: string; changeName?: () => void }) {
  const navigate = useNavigate();
  const account = useAccount();
  const {
    room,
    me,
    error,
    notFound,
    connected,
    stalled,
    updating,
    reactions,
    start,
    rematch,
    sendMove,
    streamMove,
    setOptions,
    setGame,
    react,
    pick,
  } = useRoom(code, name);
  const [copied, setCopied] = useState(false);
  const playing = !!me && room?.status === 'playing' && room.players.some((p) => p.id === me);
  // Leaving a tournament match before it's decided loses it, also between its games.
  const binding = playing || (!!me && !!room?.match && !room.match.winner);
  // Kept while you look at other pages, to come back here; dropped once you
  // see the game over (or can't get back in).
  const gameId = room?.gameId;
  const settled = !!error || (!!room && !!me);
  useEffect(() => {
    if (binding && gameId && me) setActiveGame({ code, gameId, me });
    else if (settled && currentActiveGame()?.code === code) setActiveGame(null);
  }, [binding, settled, code, gameId, me]);
  // Fetch the game's screens while the room waits in the lobby.
  useEffect(() => {
    const game = findOnlineGame(gameId);
    if (game) preloadGame(game);
  }, [gameId]);
  // Tournaments: from the bracket (or the match just played) to your next match.
  const tournamentCode = room?.tournament ? code : room?.match?.tournament;
  const nextMatch = openMatch(room?.tournament, me);
  useEffect(() => {
    if (nextMatch) navigate(`/room/${nextMatch}`, { replace: true });
  }, [nextMatch, navigate]);
  useEffect(() => {
    if (!tournamentCode) return;
    const onMatch = (p: { code: string; tournament: string }) => {
      if (p.tournament === tournamentCode) navigate(`/room/${p.code}`, { replace: true });
    };
    socket.on('tournament:match', onMatch);
    return () => {
      socket.off('tournament:match', onMatch);
    };
  }, [tournamentCode, navigate]);
  // Going back (or "Esci") asks first, while the game is on.
  const [confirmLeave, setConfirmLeave] = useState(false);
  const out = playing && !!getGame(room.gameId)?.isOut?.(room.state, me);
  useBackGuard(binding, `/room/${code}`, () => setConfirmLeave(true));
  // The game ended meanwhile: don't ask again at the rematch.
  useEffect(() => {
    if (!binding) setConfirmLeave(false);
  }, [binding]);
  // Hides the others' reactions until turned back on (one's own still show).
  const [muted, setMuted] = useState(false);
  // Some games show the last move first (e.g. a reveal), then the end screen.
  const ended = useHeld(!!room?.result, findOnlineGame(room?.gameId)?.endDelayMs ?? 0);

  function exit() {
    setConfirmLeave(false);
    // Not in this room (e.g. it wasn't found): don't leave a game elsewhere.
    if (me) leaveGame(code);
    else leaveIdleRoom();
    const back = room?.match
      ? `/room/${room.match.tournament}`
      : room?.tournament
        ? '/tournament'
        : room?.marathon
          ? '/marathon'
          : room
            ? `/game/${room.gameId}`
            : '/games';
    navigate(back, { replace: binding });
  }

  async function share() {
    const url = `${location.origin}/room/${code}`;
    if (navigator.share) {
      await navigator.share({ title: 'TRUESAVE', text: t`Gioca con me! Stanza ${code}`, url }).catch(() => {});
    } else {
      await navigator.clipboard?.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  }

  if (error && (!room || !me)) {
    return (
      <ErrorState
        icon={<Door />}
        title={error}
        message={notFound ? t`Il codice potrebbe essere sbagliato, o la partita è già finita.` : undefined}
      >
        <button className="btn primary" onClick={exit}>
          {room ? t`Torna indietro` : t`Vai ai giochi`}
        </button>
        {notFound ? (
          <OtherCode />
        ) : (
          changeName && <button className="btn" onClick={changeName}>{t`Cambia nome`}</button>
        )}
      </ErrorState>
    );
  }

  if (!room || !me) {
    return (
      <div className="card stack">
        <p>{t`Connessione alla stanza…`}</p>
        <button className="btn" onClick={exit}>{t`Torna indietro`}</button>
      </div>
    );
  }

  const game = findOnlineGame(room.gameId);
  // Marathon rooms: the draft before the games, the series around them.
  const marathon = room.marathon ? { ...room, marathon: room.marathon } : null;
  const tournament = room.tournament ? { ...room, tournament: room.tournament } : null;
  // Started: everyone follows the bracket, and plays in the rooms of the matches.
  const started = !!tournament?.tournament.bracket;
  const { match } = room;
  const offline = !connected || stalled;
  const isHost = room.hostId === me;
  const enough = room.players.length >= room.minPlayers;
  // Player count the game doesn't allow (e.g. Scopa with 3).
  const invalidPlayers = enough ? (getGame(room.gameId).checkPlayers?.(room.players.length) ?? null) : null;
  const optionsForm = (
    <GameOptionsForm
      defs={getGame(room.gameId).options ?? []}
      values={room.options}
      onChange={isHost ? setOptions : undefined}
      // Tournament matches are one against one, however many players enter.
      players={room.tournament ? 2 : room.players.length}
    />
  );
  // Accounts can call their friends in, while there are free seats.
  const canInvite =
    !!account && !match && !started && room.status !== 'playing' && room.players.length < room.maxPlayers;
  // Seats of the computer (e.g. Burraco in pairs) aren't players of the room.
  const playerName = (id: string) =>
    [...room.players, ...room.gone].find((p) => p.id === id)?.name ?? (/^cpu\d+$/.test(id) ? t`Computer` : '?');

  let end: ReactNode = null;
  if (room.result && ended) {
    const w = room.result.winners;
    const pts = room.awarded?.[me];
    const earned = pts === undefined ? '' : plural(pts, { one: '+# punto', other: '+# punti' });
    const outcome = w.length === 0 ? 'draw' : w.includes(me) ? 'win' : 'loss';
    const playedMs = game?.playedMs?.(room.state) ?? null;
    const summary =
      outcome !== 'loss' ? (
        earned
      ) : (
        <>
          {plural(w.length, {
            one: `Ha vinto ${ph({ names: listNames(w.map(playerName)) })}`,
            other: `Hanno vinto ${ph({ names: listNames(w.map(playerName)) })}`,
          })}
          {pts ? ` · ${earned}` : ''}
        </>
      );
    const detail =
      playedMs === null ? (
        summary
      ) : (
        <>
          {summary}
          <br />
          <GameLength ms={playedMs} />
        </>
      );
    // Once everyone asks for the rematch, the room goes back to the lobby (rules, then the host starts).
    const asked = room.rematch.includes(me);
    const goneNames = listNames(room.gone.map((p) => p.name));
    const winnable = hasWinner(room.gameId);
    const blocked = invalidPlayers
      ? tr(invalidPlayers)
      : enough
        ? null
        : room.gone.length > 0
          ? winnable
            ? plural(room.gone.length, {
                one: `${ph({ goneNames })} ha lasciato la stanza: la rivincita non è più possibile.`,
                other: `${ph({ goneNames })} hanno lasciato la stanza: la rivincita non è più possibile.`,
              })
            : plural(room.gone.length, {
                one: `${ph({ goneNames })} ha lasciato la stanza: non si può più iniziare una nuova partita.`,
                other: `${ph({ goneNames })} hanno lasciato la stanza: non si può più iniziare una nuova partita.`,
              })
          : winnable
            ? t`Non ci sono più abbastanza giocatori per la rivincita.`
            : t`Non ci sono più abbastanza giocatori per una nuova partita.`;
    end = marathon ? (
      <MarathonEnd room={marathon} me={me} points={detail} onStart={start} onBack={() => leaveGame(code)} />
    ) : match ? (
      <MatchEnd match={match} me={me} outcome={outcome} detail={detail} onBack={() => leaveGame(code)} />
    ) : (
      <EndScreen
        outcome={outcome}
        title={winnable ? undefined : t`Partita finita!`}
        rematchLabel={winnable ? undefined : t`Nuova partita`}
        detail={detail}
        onRematch={() => rematch(!asked)}
        rematchDisabled={!!blocked}
        rematchAsked={asked}
        rematchCount={room.rematch.length > 0 && !blocked ? `${room.rematch.length}/${room.players.length}` : undefined}
        onBack={() => leaveGame(code)}
      >
        {canInvite && <RoomInvites room={room} />}
        <RematchStatus room={room} me={me} blocked={blocked} />
      </EndScreen>
    );
  }

  return (
    <>
      <div className="room-head">
        <button className="back" onClick={() => (binding ? setConfirmLeave(true) : exit())}>
          <ArrowLeft size={18} /> {t`Esci`}
        </button>
        <span className="muted with-icon">
          {marathon && <Trophy size={16} />}
          {marathon && room.status === 'lobby' && t`Maratona`}
          {game && !(marathon && room.status === 'lobby') && (
            <>
              <game.icon size={16} /> {tr(game.name)}
            </>
          )}
        </span>
        <span className="row">
          {game && !(marathon && room.status === 'lobby') && (
            <RulesButton Rules={game.Rules} title={tr(game.name)} discreet={room.status !== 'lobby'} />
          )}
          <Link to={`/watch/${code}`} target="_blank" className="room-code" title={t`Apri lo schermo spettatore`}>
            <Tv size={16} />
          </Link>
          <button className="room-code" onClick={share} title={t`Condividi`}>
            {code} {copied ? <Check size={16} /> : <Share2 size={16} />}
          </button>
        </span>
      </div>
      <ConnectionNotice problem={updating ? 'updating' : !connected ? 'lost' : stalled ? 'stalled' : null} />

      {/* Pinned during a game, so reactions stay in view while scrolling the board. */}
      {!started && (
        <ul className={room.status === 'lobby' ? 'players' : 'players pinned'}>
          {room.players.map((p, i) => (
            <li key={p.id} className={p.connected ? '' : 'offline'}>
              <Avatar id={p.avatar} name={p.name} size={26} frame={p.frame} />
              {p.name}
              <PlayerTitle id={p.title} />
              {p.id === me && ` (${t`tu`})`}
              {p.id === room.hostId && <Crown size={14} className="crown" aria-label={t`Host`} />}
              {room.teams && (
                <span className={`team-tag team-${room.teams[i]}`}>{t`Squadra ${ph({ n: room.teams[i] + 1 })}`}</span>
              )}
              {reactions[p.id] && (!muted || p.id === me) && (
                <ReactionBubble key={reactions[p.id].key} reaction={reactions[p.id].reaction} />
              )}
            </li>
          ))}
          {room.gone.map((p) => (
            <li key={p.id} className="offline gone" title={t`Ha lasciato la stanza`}>
              <Avatar id={p.avatar} name={p.name} size={26} frame={p.frame} />
              {p.name}
              <LogOut size={14} aria-label={t`Ha lasciato la stanza`} />
            </li>
          ))}
          {Array.from({ length: Math.max(0, room.minPlayers - room.players.length - room.gone.length) }, (_, i) => (
            <li key={`empty-${i}`} className="empty">{t`In attesa…`}</li>
          ))}
        </ul>
      )}
      {/* A started tournament counts its own players among the spectators. */}
      {room.spectators > 0 && !started && (
        <p className="hint with-icon room-spectators">
          <Eye size={14} /> {plural(room.spectators, { one: `# schermo spettatore`, other: `# schermi spettatore` })}
        </p>
      )}

      {room.status === 'lobby' && marathon && (
        <MarathonLobby room={marathon} me={me} code={code} onPick={pick} onStart={start} />
      )}
      {room.status === 'lobby' && marathon && canInvite && (
        <div className="card stack center">
          <RoomInvites room={room} />
        </div>
      )}

      {room.status === 'playing' && marathon && <MarathonBanner room={marathon} />}

      {match && <MatchBanner match={match} />}
      {match && room.status === 'lobby' && <MatchLobby match={match} me={me} />}
      {tournament &&
        (started ? (
          <TournamentBoard room={tournament} me={me} />
        ) : (
          <TournamentLobby
            room={tournament}
            me={me}
            code={code}
            options={optionsForm}
            invites={canInvite && <RoomInvites room={room} />}
            onGame={setGame}
            onStart={start}
          />
        ))}

      {room.status === 'lobby' && !marathon && !tournament && !match && (
        <div className="card stack center">
          {optionsForm}
          {canInvite && <RoomInvites room={room} />}
          {enough ? (
            invalidPlayers ? (
              <p className="error">{tr(invalidPlayers)}</p>
            ) : isHost ? (
              <button className="btn primary" onClick={start}>{t`Inizia la partita`}</button>
            ) : (
              <p>{t`In attesa che l'host avvii la partita…`}</p>
            )
          ) : (
            <p>
              <Trans>
                Condividi il codice <b>{code}</b> per invitare qualcuno.
              </Trans>
            </p>
          )}
        </div>
      )}

      {room.status !== 'lobby' && !tournament && game && (
        // The table keeps the names of who left after the game.
        // Offline or stalling, moves are dropped: the board says so and takes no taps.
        <div className={offline ? 'room-game offline' : 'room-game'} inert={offline}>
          <game.Online
            room={room.gone.length ? { ...room, players: [...room.players, ...room.gone] } : room}
            me={me}
            sendMove={sendMove}
            streamMove={streamMove}
          />
        </div>
      )}

      {end}

      {error && <p className="error">{error}</p>}

      {room.players.length > 1 && <ReactionPicker onSend={react} muted={muted} onMute={setMuted} />}

      <LeaveGameDialog
        open={confirmLeave && binding}
        onLeave={exit}
        onStay={() => setConfirmLeave(false)}
        message={
          match
            ? t`Se esci, perdi la sfida e sei fuori dal torneo.`
            : out
              ? t`Sei fuori dalla partita: se esci, gli altri continuano a giocare.`
              : undefined
        }
      />
    </>
  );
}

/** Joins another room, for when the code didn't match one. */
function OtherCode() {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const join = (e: FormEvent) => {
    e.preventDefault();
    if (code.trim().length >= 4) navigate(`/room/${code.trim().toUpperCase()}`);
  };
  return (
    <form className="row" onSubmit={join}>
      <input
        className="code-input"
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
        placeholder={t`CODICE`}
        maxLength={4}
      />
      <button className="btn" disabled={code.trim().length < 4}>{t`Entra`}</button>
    </form>
  );
}

/** `on`, turning true only `ms` after it does (false again at once). */
function useHeld(on: boolean, ms: number) {
  const [held, setHeld] = useState(on);
  useEffect(() => {
    if (!on || ms <= 0) {
      setHeld(on);
      return;
    }
    const timer = setTimeout(() => setHeld(true), ms);
    return () => clearTimeout(timer);
  }, [on, ms]);
  return on && (held || ms <= 0);
}
