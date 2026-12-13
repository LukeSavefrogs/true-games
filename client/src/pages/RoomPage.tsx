import { Trans } from '@lingui/react/macro';
import { t, plural, ph } from '@lingui/core/macro';
import { getGame } from '@veroplay/shared';
import { ArrowLeft, Check, Crown, Eye, Share2, Tv } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Avatar } from '../components/Avatar';
import { GameOptionsForm } from '../components/GameOptionsForm';
import { NameForm } from '../components/NameForm';
import { OutcomeTitle } from '../components/OutcomeTitle';
import { ReactionBubble, ReactionPicker } from '../components/Reactions';
import { RulesButton } from '../components/RulesButton';
import { findGame } from '../games';
import { listNames, tr } from '../i18n';
import { useAccount } from '../net/account';
import { leaveRoom } from '../net/socket';
import { getName } from '../net/storage';
import { useRoom } from '../net/useRoom';

export function RoomPage() {
  const { code = '' } = useParams();
  const account = useAccount();
  const [guestName, setName] = useState(getName());
  if (account === undefined) return null;
  // With an account the server always uses the username.
  const name = account ? account.username : guestName;
  if (!name) return <NameForm onDone={setName} cta={t`Entra nella stanza`} />;
  // Guests can pick another name, e.g. if theirs belongs to an account.
  return <Room code={code.toUpperCase()} name={name} changeName={account ? undefined : () => setName('')} />;
}

function Room({ code, name, changeName }: { code: string; name: string; changeName?: () => void }) {
  const navigate = useNavigate();
  const { room, me, error, connected, reactions, start, sendMove, setOptions, react } = useRoom(code, name);
  const [copied, setCopied] = useState(false);
  // Hides the others' reactions until turned back on (one's own still show).
  const [muted, setMuted] = useState(false);

  function exit() {
    leaveRoom();
    navigate(room ? `/game/${room.gameId}` : '/');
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

  if (!room || !me) {
    return (
      <div className="card stack">
        <p>{error ?? t`Connessione alla stanza…`}</p>
        {error && changeName && (
          <button className="btn primary" onClick={changeName}>{t`Cambia nome`}</button>
        )}
        <button className="btn" onClick={exit}>{t`Torna indietro`}</button>
      </div>
    );
  }

  const game = findGame(room.gameId);
  const isHost = room.hostId === me;
  const enough = room.players.length >= room.minPlayers;
  // Player count the game doesn't allow (e.g. Scopa with 3).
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
    const pts = room.awarded?.[me];
    const earned = pts === undefined ? '' : plural(pts, { one: '+# punto', other: '+# punti' });
    banner =
      w.length === 0 ? <OutcomeTitle outcome="draw">{earned}</OutcomeTitle> :
      w.includes(me) ? <OutcomeTitle outcome="win">{earned}</OutcomeTitle> :
      <OutcomeTitle outcome="loss">
        {plural(w.length, { one: `Ha vinto ${ph({ names: listNames(w.map(playerName)) })}`, other: `Hanno vinto ${ph({ names: listNames(w.map(playerName)) })}` })}
        {pts ? ` · ${earned}` : ''}
      </OutcomeTitle>;
  }

  return (
    <>
      <div className="room-head">
        <button className="back" onClick={exit}>
          <ArrowLeft size={18} /> {t`Esci`}
        </button>
        <span className="muted with-icon">
          {game && <game.icon size={16} />} {game && tr(game.name)}
        </span>
        <span className="row">
          {game?.Rules && <RulesButton Rules={game.Rules} title={tr(game.name)} />}
          <Link to={`/watch/${code}`} target="_blank" className="room-code" title={t`Apri lo schermo spettatore`}>
            <Tv size={16} />
          </Link>
          <button className="room-code" onClick={share} title={t`Condividi`}>
            {code} {copied ? <Check size={16} /> : <Share2 size={16} />}
          </button>
        </span>
      </div>
      {!connected && <p className="error">{t`Connessione persa, riconnessione…`}</p>}

      {/* Pinned during a game, so reactions stay in view while scrolling the board. */}
      <ul className={room.status === 'lobby' ? 'players' : 'players pinned'}>
        {room.players.map((p) => (
          <li key={p.id} className={p.connected ? '' : 'offline'}>
            <Avatar id={p.avatar} name={p.name} size={26} />
            {p.name}
            {p.id === me && ` (${t`tu`})`}
            {p.id === room.hostId && <Crown size={14} className="crown" aria-label={t`Host`} />}
            {reactions[p.id] && (!muted || p.id === me) && (
              <ReactionBubble key={reactions[p.id].key} reaction={reactions[p.id].reaction} />
            )}
          </li>
        ))}
        {Array.from({ length: Math.max(0, room.minPlayers - room.players.length) }, (_, i) => (
          <li key={`empty-${i}`} className="empty">{t`In attesa…`}</li>
        ))}
      </ul>
      {room.spectators > 0 && (
        <p className="hint with-icon">
          <Eye size={14} /> {plural(room.spectators, { one: `# schermo spettatore`, other: `# schermi spettatore` })}
        </p>
      )}

      {room.status === 'lobby' && (
        <div className="card stack center">
          {optionsForm}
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
              <Trans>Condividi il codice <b>{code}</b> per invitare qualcuno.</Trans>
            </p>
          )}
        </div>
      )}

      {room.status !== 'lobby' && game && <game.Online room={room} me={me} sendMove={sendMove} />}

      {banner && (
        <div className="card stack center">
          {banner}
          {optionsForm}
          {invalidPlayers && <p className="error">{tr(invalidPlayers)}</p>}
          {isHost ? (
            <button className="btn primary" onClick={start} disabled={!enough || !!invalidPlayers}>{t`Rivincita`}</button>
          ) : (
            <p className="muted">{t`L'host può avviare la rivincita.`}</p>
          )}
          <button className="btn" onClick={() => { leaveRoom(); navigate('/'); }}>{t`Torna ai giochi`}</button>
        </div>
      )}

      {error && <p className="error">{error}</p>}

      {room.players.length > 1 && <ReactionPicker onSend={react} muted={muted} onMute={setMuted} />}
    </>
  );
}
