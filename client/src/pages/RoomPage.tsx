import { Form } from '@base-ui/react/form';
import { Trans } from '@lingui/react/macro';
import { t, plural, ph } from '@lingui/core/macro';
import { getGame, roomHasWinner, stillIn } from '@veroplay/shared';
import { ArrowLeft, Check, Share2, Tv } from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ConnectionNotice } from '../components/ConnectionNotice';
import { afterBack, useBackGuard } from '../components/backGuard';
import { WindowLock } from '../components/Dialog';
import { GameBar, LobbyPlayers } from '../components/GameBar';
import { GameClock, GameLength } from '../components/GameClock';
import { GameOptionsForm } from '../components/GameOptionsForm';
import { LeaveGameDialog } from '../components/LeaveGameDialog';
import { NameForm } from '../components/NameForm';
import { EndScreen } from '../components/EndScreen';
import { useEndShown } from '../components/useEndShown';
import { RematchStatus } from '../components/RematchStatus';
import { ErrorState } from '../components/ErrorState';
import { RoomInvites } from '../components/RoomInvites';
import { SeatsProvider } from '../components/Seats';
import { ReactionPicker } from '../components/Reactions';
import { RulesButton } from '../components/RulesButton';
import { SuspendedGuard } from '../components/SuspendedGuard';
import { findOnlineGame } from '../games';
import { preloadGame } from '../games/lazyGame';
import { listNames, tr } from '../i18n';
import { MarathonBanner, MarathonEnd, MarathonLobby } from '../marathon/MarathonRoom';
import { useAccount, beforeSwitchingPlayer } from '../net/account';
import { socket } from '../net/socket';
import {
  activeIn,
  currentActiveGame,
  currentAwayGame,
  forgetLostSeat,
  leaveGame,
  leaveIdleRoom,
  leaveTournament,
  setActiveGame,
} from '../net/activeGame';
import { shareRoom } from '../net/share';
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
import { CodeField } from '../components/ui/CodeField';
import { Button } from '../components/ui/Button';
import Door from '~icons/noto/door';

export function RoomPage() {
  const { code = '' } = useParams();
  const account = useAccount();
  const [guestName, setName] = useState(getName());
  const navigate = useNavigate();
  // Decided on arrival only: switching the wrapper later (e.g. once the game
  // starts and becomes the active one) would remount the room mid-game.
  const rejoining = useMemo(() => {
    const active = currentActiveGame();
    // No game is on in a waiting room: single-player ones may have been left halfway since.
    const games = [active?.waiting ? undefined : active?.code, currentAwayGame()?.code];
    return games.includes(code.toUpperCase());
  }, [code]);
  if (account === undefined) return null;
  // With an account the server always uses the username.
  const name = account ? account.username : guestName;
  if (!name) return <NameForm onDone={setName} cta={t`Join the room`} />;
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
    setHost,
    react,
    pick,
  } = useRoom(code, name);
  const [copied, setCopied] = useState(false);
  const playing = !!me && room?.status === 'playing' && room.players.some((p) => p.id === me);
  // Leaving a tournament match before it's decided loses it, also between its games.
  // Leaving the bracket while still in the tournament loses the next one.
  const competing = !!me && !!room?.tournament && stillIn(room.tournament, me);
  // Until the page changes: once out, the guard would go back by itself, over the way out.
  const [leaving, setLeaving] = useState(false);
  const binding = leaving || playing || competing || (!!me && !!room?.match && !room.match.winner);
  // Kept while you look at other pages, to come back here; dropped once you
  // are no longer in the room (or can't get back in).
  const gameId = room?.gameId;
  const active = room && me ? activeIn(room, me, true) : null;
  const seated = !!active;
  const activeGameId = active?.gameId ?? null;
  const waiting = active?.waiting;
  const inMarathon = active?.marathon;
  const inTournament = active?.tournament;
  const settled = !!error || (!!room && !!me);
  useEffect(() => {
    if (seated && me)
      setActiveGame({ code, gameId: activeGameId, me, waiting, marathon: inMarathon, tournament: inTournament });
    else if (settled && currentActiveGame()?.code === code) setActiveGame(null);
  }, [seated, settled, code, activeGameId, me, waiting, inMarathon, inTournament]);
  useEffect(() => () => forgetLostSeat(code), [code]);
  // Logged in from another tab: out of the room, as the one who logs in is told.
  useEffect(() => beforeSwitchingPlayer(() => void navigate('/games')), [navigate]);
  // Fetch the game's screens while the room waits in the lobby.
  useEffect(() => {
    const game = findOnlineGame(gameId);
    if (game) preloadGame(game);
  }, [gameId]);
  // Tournaments: from the bracket (or the match just played) to your next match.
  const tournamentCode = room?.tournament ? code : room?.match?.tournament;
  const nextMatch = openMatch(room?.tournament, me);
  useEffect(() => {
    if (nextMatch) afterBack(() => navigate(`/room/${nextMatch}`, { replace: true }));
  }, [nextMatch, navigate]);
  useEffect(() => {
    if (!tournamentCode) return;
    const onMatch = (p: { code: string; tournament: string }) => {
      if (p.tournament === tournamentCode) afterBack(() => navigate(`/room/${p.code}`, { replace: true }));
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
  const { shown: ended, onBusy } = useEndShown(!!room?.result, findOnlineGame(room?.gameId)?.endDelayMs);

  const [leaveError, setLeaveError] = useState<string | null>(null);

  async function exit() {
    setConfirmLeave(false);
    setLeaveError(null);
    if (competing) {
      setLeaving(true);
      const failed = await leaveTournament(code);
      if (failed) {
        setLeaving(false);
        return setLeaveError(failed);
      }
    }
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
    if (!(await shareRoom(code))) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  if (error && (!room || !me)) {
    return (
      <ErrorState
        icon={<Door />}
        title={error}
        message={notFound ? t`The code may be wrong, or the game is already over.` : undefined}
      >
        <Button className="btn primary" onClick={exit}>
          {room ? t`Go back` : t`Go to the games`}
        </Button>
        {notFound ? (
          <OtherCode />
        ) : (
          changeName && <Button className="btn" onClick={changeName}>{t`Change name`}</Button>
        )}
      </ErrorState>
    );
  }

  if (!room || !me) {
    return (
      <div className="card stack">
        <p>{t`Connecting to the room…`}</p>
        <Button className="btn" onClick={exit}>{t`Go back`}</Button>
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
  const invalidPlayers = enough
    ? (getGame(room.gameId).checkPlayers?.(room.players.length, room.options) ?? null)
    : null;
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
    const earned = pts === undefined ? '' : plural(pts, { one: '+# point', other: '+# points' });
    const outcome = w.length === 0 ? 'draw' : w.includes(me) ? 'win' : 'loss';
    const played = room.playedMs == null ? null : Math.floor(room.playedMs / 1000);
    const summary =
      outcome !== 'loss' ? (
        earned
      ) : (
        <>
          {plural(w.length, {
            one: `${ph({ names: listNames(w.map(playerName)) })} won`,
            other: `${ph({ names: listNames(w.map(playerName)) })} won`,
          })}
          {pts ? ` · ${earned}` : ''}
        </>
      );
    const detail =
      played === null ? (
        summary
      ) : (
        <>
          {summary}
          <br />
          <GameLength seconds={played} />
        </>
      );
    // Once everyone asks for the rematch, the room goes back to the lobby (rules, then the host starts).
    const asked = room.rematch.includes(me);
    const goneNames = listNames(room.gone.map((p) => p.name));
    const winnable = roomHasWinner(room.gameId, room.options);
    // Without the options: back in the lobby the host can still pick a mode for the players left.
    const unplayable = enough ? getGame(room.gameId).checkPlayers?.(room.players.length) : null;
    const blocked = unplayable
      ? tr(unplayable)
      : enough
        ? null
        : room.gone.length > 0
          ? winnable
            ? plural(room.gone.length, {
                one: `${ph({ goneNames })} left the room: a rematch is no longer possible.`,
                other: `${ph({ goneNames })} left the room: a rematch is no longer possible.`,
              })
            : plural(room.gone.length, {
                one: `${ph({ goneNames })} left the room: a new game is no longer possible.`,
                other: `${ph({ goneNames })} left the room: a new game is no longer possible.`,
              })
          : winnable
            ? t`There aren't enough players left for a rematch.`
            : t`There aren't enough players left for a new game.`;
    end = marathon ? (
      <MarathonEnd
        room={marathon}
        me={me}
        points={detail}
        seconds={played}
        onStart={start}
        onBack={() => leaveGame(code)}
      />
    ) : match ? (
      <MatchEnd match={match} me={me} outcome={outcome} detail={detail} onBack={() => leaveGame(code)} />
    ) : (
      <EndScreen
        outcome={outcome}
        title={winnable ? undefined : t`Game over!`}
        rematchLabel={winnable ? undefined : t`New game`}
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

  const inGame = room.status !== 'lobby' && !tournament && !!game;
  const inLobby = room.status === 'lobby' && !started;
  // One bar for every room; only the bracket of a tournament needs the whole width.
  const hasBar = inGame || inLobby;
  // Before a marathon's games there is no game yet, only the draft.
  const drafting = !!marathon && inLobby;
  const title = drafting ? t`Marathon` : game ? tr(game.name) : '';
  // In marathons and tournament matches the host has nothing to decide.
  const onHost = isHost && inLobby && !marathon && !match ? setHost : undefined;
  const askExit = () => (binding ? setConfirmLeave(true) : exit());
  const shownReactions = muted ? Object.fromEntries(Object.entries(reactions).filter(([id]) => id === me)) : reactions;
  const chat = room.players.length > 1 && <ReactionPicker onSend={react} muted={muted} onMute={setMuted} />;
  const watchLink = (
    <Link to={`/watch/${code}`} target="_blank" className="room-code" title={t`Open the spectator screen`}>
      <Tv size={16} />
    </Link>
  );
  const shareButton = (
    <Button className="room-code" onClick={share} title={t`Share`}>
      {code} {copied ? <Check size={16} /> : <Share2 size={16} />}
    </Button>
  );
  const rules = game && !drafting && <RulesButton Rules={game.Rules} title={title} discreet />;

  const layout = (
    <div className={inGame ? 'room playing' : 'room'}>
      {hasBar ? (
        <GameBar
          title={title}
          onExit={askExit}
          me={me}
          lobby={inLobby}
          onHost={onHost}
          links={watchLink}
          share={shareButton}
          rules={rules}
          clock={
            inGame &&
            !game.ownClock &&
            // Missing from a server not updated yet.
            room.playedMs != null && <GameClock ms={room.playedMs} running={room.status === 'playing'} />
          }
        >
          {chat}
        </GameBar>
      ) : (
        <div className="room-head">
          <Button className="back" onClick={askExit}>
            <ArrowLeft size={18} /> {t`Leave`}
          </Button>
          <span className="room-name muted with-icon">
            {game && <game.icon size={16} />} <span>{title}</span>
          </span>
          <span className="row">
            {rules}
            {watchLink}
            {shareButton}
          </span>
        </div>
      )}
      <div className="room-main">
        <ConnectionNotice problem={updating ? 'updating' : !connected ? 'lost' : stalled ? 'stalled' : null} />

        {inLobby && <GameFromTop />}
        {inLobby && <LobbyPlayers me={me} onHost={onHost} />}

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
                <Button className="btn primary" onClick={start}>{t`Start the game`}</Button>
              ) : (
                <p>{t`Waiting for the host to start the game…`}</p>
              )
            ) : (
              <p>
                <Trans>
                  Share the code <b>{code}</b> to invite someone.
                </Trans>
              </p>
            )}
          </div>
        )}

        {room.status !== 'lobby' && !tournament && game && (
          // The table keeps the names of who left after the game.
          // Offline or stalling, moves are dropped: the board says so and takes no taps.
          <WindowLock value={offline}>
            <div className={offline ? 'room-game offline' : 'room-game'} inert={offline}>
              <game.Online
                room={room.gone.length ? { ...room, players: [...room.players, ...room.gone] } : room}
                me={me}
                sendMove={sendMove}
                streamMove={streamMove}
                onBusy={onBusy}
              />
            </div>
          </WindowLock>
        )}

        {end}

        {(error ?? leaveError) && <p className="error">{error ?? leaveError}</p>}

        <LeaveGameDialog
          open={confirmLeave && binding}
          onLeave={exit}
          onStay={() => setConfirmLeave(false)}
          message={
            match
              ? t`If you leave, you lose the match and you're out of the tournament.`
              : competing
                ? t`If you leave, you lose your next match and you're out of the tournament.`
                : out
                  ? t`If you leave, the others go on without you.`
                  : undefined
          }
        />
      </div>
    </div>
  );
  return hasBar ? (
    // Its own key: the list opened in the lobby doesn't stay open over the game.
    <SeatsProvider key={inGame ? 'game' : 'lobby'} room={room} reactions={shownReactions}>
      {layout}
    </SeatsProvider>
  ) : (
    layout
  );
}

/**
 * In the lobby: the game starts from the top of the page. Otherwise Chrome remembers how far down the
 * lobby was, and jumps there as soon as the game's page is long enough, even at the end of the game.
 */
function GameFromTop() {
  useLayoutEffect(() => {
    const { pathname } = window.location;
    // While the lobby is still there; not when leaving for another page, which has its own place.
    return () => {
      if (window.location.pathname === pathname) window.scrollTo({ top: 0, behavior: 'instant' });
    };
  }, []);
  return null;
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
    <Form className="row" onSubmit={join}>
      <CodeField value={code} onChange={setCode} />
      <Button type="submit" className="btn" disabled={code.trim().length < 4}>{t`Join`}</Button>
    </Form>
  );
}
