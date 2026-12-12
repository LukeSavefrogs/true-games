import { getGame, joinNames, POINTS } from '@veroplay/shared';
import { ArrowLeft, Check, Crown, Eye, PartyPopper, Share2, Tv } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { GameOptionsForm } from '../components/GameOptionsForm';
import { NameForm } from '../components/NameForm';
import { findGame } from '../games';
import { leaveRoom } from '../net/socket';
import { getName } from '../net/storage';
import { useRoom } from '../net/useRoom';

export function RoomPage() {
  const { code = '' } = useParams();
  const [name, setName] = useState(getName());
  if (!name) return <NameForm onDone={setName} cta="Entra nella stanza" />;
  return <Room code={code.toUpperCase()} name={name} />;
}

function Room({ code, name }: { code: string; name: string }) {
  const navigate = useNavigate();
  const { room, me, error, connected, start, sendMove, setOptions } = useRoom(code, name);
  const [copied, setCopied] = useState(false);

  function exit() {
    leaveRoom();
    navigate(room ? `/game/${room.gameId}` : '/');
  }

  async function share() {
    const url = `${location.origin}/room/${code}`;
    if (navigator.share) {
      await navigator.share({ title: 'veroPlay', text: `Gioca con me! Stanza ${code}`, url }).catch(() => {});
    } else {
      await navigator.clipboard?.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  }

  if (!room || !me) {
    return (
      <div className="card stack">
        <p>{error ?? 'Connessione alla stanza…'}</p>
        <button className="btn" onClick={exit}>Torna indietro</button>
      </div>
    );
  }

  const game = findGame(room.gameId);
  const isHost = room.hostId === me;
  const enough = room.players.length >= room.minPlayers;
  // Numero di giocatori che il gioco non accetta (es. Scopa in 3).
  const invalidPlayers = enough ? (getGame(room.gameId).checkPlayers?.(room.players.length) ?? null) : null;
  const optionsForm = (
    <GameOptionsForm
      defs={getGame(room.gameId).options ?? []}
      values={room.options}
      onChange={isHost ? setOptions : undefined}
    />
  );
  const playerName = (id: string) => room.players.find((p) => p.id === id)?.name ?? '?';

  let banner: ReactNode = null;
  if (room.result) {
    const w = room.result.winners;
    banner =
      w.length === 0 ? `Pareggio! +${POINTS.draw} punto` :
      w.includes(me) ? <>Hai vinto! +{POINTS.win} punti <PartyPopper size={20} /></> :
      `${w.length > 1 ? 'Hanno' : 'Ha'} vinto ${joinNames(w.map(playerName))}`;
  }

  return (
    <>
      <div className="room-head">
        <button className="back" onClick={exit}>
          <ArrowLeft size={18} /> Esci
        </button>
        <span className="muted with-icon">
          {game && <game.icon size={16} />} {game?.name}
        </span>
        <span className="row">
          <Link to={`/watch/${code}`} target="_blank" className="room-code" title="Apri lo schermo spettatore">
            <Tv size={16} />
          </Link>
          <button className="room-code" onClick={share} title="Condividi">
            {code} {copied ? <Check size={16} /> : <Share2 size={16} />}
          </button>
        </span>
      </div>
      {!connected && <p className="error">Connessione persa, riconnessione…</p>}

      <ul className="players">
        {room.players.map((p) => (
          <li key={p.id} className={p.connected ? '' : 'offline'}>
            {p.name}
            {p.id === me && ' (tu)'}
            {p.id === room.hostId && <Crown size={14} className="crown" aria-label="host" />}
          </li>
        ))}
        {Array.from({ length: Math.max(0, room.minPlayers - room.players.length) }, (_, i) => (
          <li key={`empty-${i}`} className="empty">In attesa…</li>
        ))}
      </ul>
      {room.spectators > 0 && (
        <p className="hint with-icon">
          <Eye size={14} /> {room.spectators === 1 ? '1 schermo spettatore' : `${room.spectators} schermi spettatore`}
        </p>
      )}

      {room.status === 'lobby' && (
        <div className="card stack center">
          {optionsForm}
          {enough ? (
            invalidPlayers ? (
              <p className="error">{invalidPlayers}</p>
            ) : isHost ? (
              <button className="btn primary" onClick={start}>Inizia la partita</button>
            ) : (
              <p>In attesa che l'host avvii la partita…</p>
            )
          ) : (
            <p>Condividi il codice <b>{code}</b> per invitare qualcuno.</p>
          )}
        </div>
      )}

      {room.status !== 'lobby' && game && <game.Online room={room} me={me} sendMove={sendMove} />}

      {banner && (
        <div className="card stack center">
          <p className="status done with-icon">{banner}</p>
          {optionsForm}
          {invalidPlayers && <p className="error">{invalidPlayers}</p>}
          {isHost ? (
            <button className="btn primary" onClick={start} disabled={!enough || !!invalidPlayers}>Rivincita</button>
          ) : (
            <p className="muted">L'host può avviare la rivincita.</p>
          )}
        </div>
      )}

      {error && <p className="error">{error}</p>}
    </>
  );
}
