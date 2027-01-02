import { Form } from '@base-ui/react/form';
import { t, plural, ph } from '@lingui/core/macro';
import { roomHasWinner } from '@veroplay/shared';
import { ArrowLeft, Crown, Eye, Maximize, Minimize, PartyPopper } from 'lucide-react';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { Avatar } from '../components/Avatar';
import { GameClock } from '../components/GameClock';
import { ReactionBubble } from '../components/Reactions';
import { useEndShown, useHeld } from '../components/useEndShown';
import { JoinQr } from '../components/JoinQr';
import { findOnlineGame } from '../games';
import { listNames, tr } from '../i18n';
import { MarathonBanner } from '../marathon/MarathonRoom';
import { socket } from '../net/socket';
import { MatchBanner, TournamentBoard } from '../tournament/TournamentRoom';
import type { ShownReactions } from '../net/useReactions';
import { useSpectate } from '../net/useSpectate';
import { CodeField } from '../components/ui/CodeField';
import { Button } from '../components/ui/Button';
import './watch.css';

/** How long the result of a tournament match stays before going back to the bracket. */
const RESULT_MS = 6_000;

/** Spectator screen: put it on a TV or monitor for everyone to watch. */
export function WatchPage() {
  const { code = '' } = useParams();
  const upper = code.toUpperCase();
  const { room, error, closed, connected, reactions } = useSpectate(upper);
  useWakeLock();
  const navigate = useNavigate();
  // Opened from a tournament's bracket: the page to go back to.
  const from: string | undefined = useLocation().state?.back;
  const match = room?.match;
  const back = from ?? (match && `/watch/${match.tournament}`);
  // The result waits for the last move to be shown.
  const finished = !!room?.result || !!match?.winner;
  const { shown: ended, onBusy } = useEndShown(finished, findOnlineGame(room?.gameId)?.endDelayMs);
  const marathon = useHeld(room?.marathon, finished && !ended);
  // Once the match is decided, on to the bracket: after a look at the result, or at once if everyone left.
  const over = !!match?.winner && ended;
  useEffect(() => {
    if (!back || (!over && !closed)) return;
    const timer = setTimeout(() => navigate(back, { replace: true }), closed ? 0 : RESULT_MS);
    return () => clearTimeout(timer);
  }, [over, closed, back, navigate]);
  // Who follows a match while waiting for their own is called to it. Only if
  // they came from the bracket: a TV showing the match stays on it.
  useEffect(() => {
    if (!from?.startsWith('/room/')) return;
    const onMatch = (p: { code: string }) => navigate(`/room/${p.code}`, { replace: true });
    socket.on('tournament:match', onMatch);
    return () => {
      socket.off('tournament:match', onMatch);
    };
  }, [from, navigate]);

  const joinUrl = `${location.origin}/room/${upper}`;
  const game = room && findOnlineGame(room.gameId);
  // Seats of the computer (e.g. Burraco in pairs) aren't players of the room.
  const name = (id: string) =>
    [...(room?.players ?? []), ...(room?.gone ?? [])].find((p) => p.id === id)?.name ??
    (/^cpu\d+$/.test(id) ? t`Computer` : '?');

  let body: ReactNode;
  if (closed || (!room && error)) {
    body = (
      <div className="watch-center">
        <p className="watch-big">{closed ? t`The room has been closed.` : error}</p>
        {!back && <CodeForm />}
      </div>
    );
  } else if (!room) {
    body = <p className="watch-center watch-big">{t`Connecting…`}</p>;
  } else if (match && room.status === 'lobby') {
    body = (
      <div className="watch-center">
        <p className="watch-big">
          {match.winner ? t`${ph({ name: name(match.winner) })} goes through!` : t`Waiting for the players…`}
        </p>
        <Players room={room} reactions={reactions} />
      </div>
    );
  } else if (room.status === 'lobby') {
    const missing = room.minPlayers - room.players.length;
    body = (
      <div className="watch-lobby">
        <JoinQr url={joinUrl} className="watch-qr" />
        <div className="watch-join">
          <p className="muted">{t`Scan the QR code or join with the code`}</p>
          <p className="watch-code">{upper}</p>
          <p className="muted">{location.host}</p>
          <Players room={room} reactions={reactions} />
          <p className="watch-big">
            {missing > 0
              ? plural(missing, { one: '# more player needed…', other: '# more players needed…' })
              : t`Waiting for the host to start the game…`}
          </p>
        </div>
      </div>
    );
  } else if (room.tournament) {
    body = <TournamentBoard room={{ ...room, tournament: room.tournament }} me={null} />;
  } else {
    const w = room.result?.winners ?? [];
    body = (
      <div className="watch-game">
        {game && <game.Online room={room} me={null} sendMove={() => {}} onBusy={onBusy} />}
        <aside className="watch-side">
          {marathon && <MarathonBanner room={{ ...room, marathon }} />}
          {match && <MatchBanner match={match} />}
          {ended && match?.winner ? (
            <p className="watch-result with-icon">
              {match.round === match.rounds - 1
                ? t`${ph({ name: name(match.winner) })} wins the tournament!`
                : t`${ph({ name: name(match.winner) })} goes through!`}{' '}
              <PartyPopper />
            </p>
          ) : (
            ended &&
            room.result && (
              <p className="watch-result with-icon">
                {w.length === 0 ? (
                  roomHasWinner(room.gameId, room.options) ? (
                    t`It's a draw!`
                  ) : (
                    t`Game over!`
                  )
                ) : (
                  <>
                    {plural(w.length, {
                      one: `${ph({ names: listNames(w.map(name)) })} won!`,
                      other: `${ph({ names: listNames(w.map(name)) })} won!`,
                    })}{' '}
                    <PartyPopper />
                  </>
                )}
              </p>
            )
          )}
          <Players room={room} reactions={reactions} />
          {/* Nobody else can enter a tournament match. */}
          {!match && (
            <>
              <JoinQr url={joinUrl} className="watch-qr small" />
              <p className="watch-code small">{upper}</p>
            </>
          )}
        </aside>
      </div>
    );
  }

  return (
    <div className="watch">
      <header className="watch-head">
        {back ? (
          <Link to={back} replace={!!from} className="btn small">
            <ArrowLeft size={18} /> {t`Bracket`}
          </Link>
        ) : (
          <Link to="/games" className="brand">
            <img src="/logo.png" alt="" /> TRUESAVE
          </Link>
        )}
        {game && (
          <span className="with-icon muted">
            <game.icon size={20} /> {tr(game.name)}
          </span>
        )}
        {game && !game.ownClock && room.playedMs != null && (
          <GameClock ms={room.playedMs} running={room.status === 'playing'} />
        )}
        <span className="watch-tools">
          {room && (
            <span className="with-icon muted" title={t`Spectators`}>
              <Eye size={18} /> {room.spectators}
            </span>
          )}
          {!connected && <span className="error">{t({ message: 'Reconnecting…', context: 'watching' })}</span>}
          <FullscreenButton />
        </span>
      </header>
      {body}
    </div>
  );
}

function Players({
  room,
  reactions,
}: {
  room: NonNullable<ReturnType<typeof useSpectate>['room']>;
  reactions: ShownReactions;
}) {
  return (
    <ul className="players watch-players">
      {room.players.map((p) => (
        <li key={p.id} className={p.connected ? '' : 'offline'}>
          <Avatar id={p.avatar} name={p.name} size={36} frame={p.frame} />
          {p.name}
          {p.id === room.hostId && <Crown size={16} className="crown" aria-label={t`Host`} />}
          {reactions[p.id] && <ReactionBubble key={reactions[p.id].key} reaction={reactions[p.id].reaction} />}
        </li>
      ))}
    </ul>
  );
}

function CodeForm() {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  function submit(e: FormEvent) {
    e.preventDefault();
    if (code.trim().length === 4) navigate(`/watch/${code.trim().toUpperCase()}`);
  }
  return (
    <Form className="row" onSubmit={submit}>
      <CodeField value={code} onChange={setCode} />
      <Button type="submit" className="btn primary" disabled={code.trim().length < 4}>{t`Watch`}</Button>
    </Form>
  );
}

function FullscreenButton() {
  const [full, setFull] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const onChange = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);
  if (!document.fullscreenEnabled) return null;
  const toggle = () =>
    full ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {});
  return (
    <Button className="theme-toggle" onClick={toggle} title={full ? t`Exit full screen` : t`Full screen`}>
      {full ? <Minimize size={18} /> : <Maximize size={18} />}
    </Button>
  );
}

/** Keeps the screen from turning off while watching (where supported). */
function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    const request = () => {
      if (document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return;
      navigator.wakeLock
        .request('screen')
        .then((l) => (lock = l))
        .catch(() => {});
    };
    request();
    document.addEventListener('visibilitychange', request);
    return () => {
      document.removeEventListener('visibilitychange', request);
      lock?.release().catch(() => {});
    };
  }, []);
}
