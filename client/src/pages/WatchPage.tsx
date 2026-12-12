import { Crown, Eye, Maximize, Minimize, PartyPopper } from 'lucide-react';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { joinNames } from '@veroplay/shared';
import { JoinQr } from '../components/JoinQr';
import { findGame } from '../games';
import { useSpectate } from '../net/useSpectate';
import './watch.css';

/** Schermo spettatore: da mettere su una TV o un monitor perché tutti guardino. */
export function WatchPage() {
  const { code = '' } = useParams();
  const upper = code.toUpperCase();
  const { room, error, closed, connected } = useSpectate(upper);
  useWakeLock();

  const joinUrl = `${location.origin}/room/${upper}`;
  const game = room && findGame(room.gameId);
  const name = (id: string) => room?.players.find((p) => p.id === id)?.name ?? '?';

  let body: ReactNode;
  if (closed || (!room && error)) {
    body = (
      <div className="watch-center">
        <p className="watch-big">{closed ? 'La stanza è stata chiusa.' : error}</p>
        <CodeForm />
      </div>
    );
  } else if (!room) {
    body = <p className="watch-center watch-big">Connessione…</p>;
  } else if (room.status === 'lobby') {
    const missing = room.minPlayers - room.players.length;
    body = (
      <div className="watch-lobby">
        <JoinQr url={joinUrl} className="watch-qr" />
        <div className="watch-join">
          <p className="muted">Inquadra il QR o entra con il codice</p>
          <p className="watch-code">{upper}</p>
          <p className="muted">{location.host}</p>
          <Players room={room} />
          <p className="watch-big">
            {missing > 0
              ? `Manca${missing > 1 ? 'no' : ''} ${missing} giocator${missing > 1 ? 'i' : 'e'}…`
              : "In attesa che l'host avvii la partita…"}
          </p>
        </div>
      </div>
    );
  } else {
    const w = room.result?.winners ?? [];
    body = (
      <div className="watch-game">
        {game && <game.Online room={room} me={null} sendMove={() => {}} />}
        <aside className="watch-side">
          {room.result && (
            <p className="watch-result with-icon">
              {w.length === 0 ? 'Pareggio!' : <>{w.length > 1 ? 'Hanno' : 'Ha'} vinto {joinNames(w.map(name))}! <PartyPopper /></>}
            </p>
          )}
          <Players room={room} />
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
          <img src="/logo.svg" alt="" /> veroPlay
        </Link>
        {game && (
          <span className="with-icon muted">
            <game.icon size={20} /> {game.name}
          </span>
        )}
        <span className="watch-tools">
          {room && (
            <span className="with-icon muted" title="Spettatori">
              <Eye size={18} /> {room.spectators}
            </span>
          )}
          {!connected && <span className="error">Riconnessione…</span>}
          <FullscreenButton />
        </span>
      </header>
      {body}
    </div>
  );
}

function Players({ room }: { room: NonNullable<ReturnType<typeof useSpectate>['room']> }) {
  return (
    <ul className="players watch-players">
      {room.players.map((p) => (
        <li key={p.id} className={p.connected ? '' : 'offline'}>
          {p.name}
          {p.id === room.hostId && <Crown size={16} className="crown" aria-label="host" />}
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
        placeholder="CODICE"
        maxLength={4}
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
      />
      <button className="btn primary" disabled={code.trim().length < 4}>Guarda</button>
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
    <button className="theme-toggle" onClick={toggle} title={full ? 'Esci da schermo intero' : 'Schermo intero'}>
      {full ? <Minimize size={18} /> : <Maximize size={18} />}
    </button>
  );
}

/** Evita che lo schermo si spenga mentre si guarda (dove supportato). */
function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    const request = () => {
      if (document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return;
      navigator.wakeLock.request('screen').then((l) => (lock = l)).catch(() => {});
    };
    request();
    document.addEventListener('visibilitychange', request);
    return () => {
      document.removeEventListener('visibilitychange', request);
      lock?.release().catch(() => {});
    };
  }, []);
}
