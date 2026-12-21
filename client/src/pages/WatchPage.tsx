import { t, plural, ph } from '@lingui/core/macro';
import { hasWinner } from '@veroplay/shared';
import { Crown, Eye, Maximize, Minimize, PartyPopper } from 'lucide-react';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Avatar } from '../components/Avatar';
import { PlayerTitle } from '../components/PlayerTitle';
import { ReactionBubble } from '../components/Reactions';
import { JoinQr } from '../components/JoinQr';
import { findOnlineGame } from '../games';
import { listNames, tr } from '../i18n';
import { MarathonBanner } from '../marathon/MarathonRoom';
import { TournamentBoard } from '../tournament/TournamentRoom';
import type { ShownReactions } from '../net/useReactions';
import { useSpectate } from '../net/useSpectate';
import './watch.css';

/** Spectator screen: put it on a TV or monitor for everyone to watch. */
export function WatchPage() {
  const { code = '' } = useParams();
  const upper = code.toUpperCase();
  const { room, error, closed, connected, reactions } = useSpectate(upper);
  useWakeLock();

  const joinUrl = `${location.origin}/room/${upper}`;
  const game = room && findOnlineGame(room.gameId);
  // Seats of the computer (e.g. Burraco in pairs) aren't players of the room.
  const name = (id: string) =>
    room?.players.find((p) => p.id === id)?.name ?? (/^cpu\d+$/.test(id) ? t`Computer` : '?');

  let body: ReactNode;
  if (closed || (!room && error)) {
    body = (
      <div className="watch-center">
        <p className="watch-big">{closed ? t`La stanza è stata chiusa.` : error}</p>
        <CodeForm />
      </div>
    );
  } else if (!room) {
    body = <p className="watch-center watch-big">{t`Connessione…`}</p>;
  } else if (room.status === 'lobby') {
    const missing = room.minPlayers - room.players.length;
    body = (
      <div className="watch-lobby">
        <JoinQr url={joinUrl} className="watch-qr" />
        <div className="watch-join">
          <p className="muted">{t`Inquadra il QR o entra con il codice`}</p>
          <p className="watch-code">{upper}</p>
          <p className="muted">{location.host}</p>
          <Players room={room} reactions={reactions} />
          <p className="watch-big">
            {missing > 0
              ? plural(missing, { one: `Manca # giocatore…`, other: `Mancano # giocatori…` })
              : t`In attesa che l'host avvii la partita…`}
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
        {game && <game.Online room={room} me={null} sendMove={() => {}} />}
        <aside className="watch-side">
          {room.marathon && <MarathonBanner room={{ ...room, marathon: room.marathon }} />}
          {room.result && (
            <p className="watch-result with-icon">
              {w.length === 0 ? (
                hasWinner(room.gameId) ? (
                  t`Pareggio!`
                ) : (
                  t`Partita finita!`
                )
              ) : (
                <>
                  {plural(w.length, {
                    one: `Ha vinto ${ph({ names: listNames(w.map(name)) })}!`,
                    other: `Hanno vinto ${ph({ names: listNames(w.map(name)) })}!`,
                  })}{' '}
                  <PartyPopper />
                </>
              )}
            </p>
          )}
          <Players room={room} reactions={reactions} />
          <JoinQr url={joinUrl} className="watch-qr small" />
          <p className="watch-code small">{upper}</p>
        </aside>
      </div>
    );
  }

  return (
    <div className="watch">
      <header className="watch-head">
        <Link to="/" className="brand">
          <img src="/logo.png" alt="" /> TRUESAVE
        </Link>
        {game && (
          <span className="with-icon muted">
            <game.icon size={20} /> {tr(game.name)}
          </span>
        )}
        <span className="watch-tools">
          {room && (
            <span className="with-icon muted" title={t`Spettatori`}>
              <Eye size={18} /> {room.spectators}
            </span>
          )}
          {!connected && <span className="error">{t`Riconnessione…`}</span>}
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
          <PlayerTitle id={p.title} />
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
    <form className="row" onSubmit={submit}>
      <input
        className="code-input"
        placeholder={t`CODICE`}
        maxLength={4}
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
      />
      <button className="btn primary" disabled={code.trim().length < 4}>{t`Guarda`}</button>
    </form>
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
    <button className="theme-toggle" onClick={toggle} title={full ? t`Esci da schermo intero` : t`Schermo intero`}>
      {full ? <Minimize size={18} /> : <Maximize size={18} />}
    </button>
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
