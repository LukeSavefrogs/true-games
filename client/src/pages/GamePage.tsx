import { Bot, Globe, Tv, Users, type LucideIcon } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { RulesButton } from '../components/RulesButton';
import { findGame } from '../games';
import { useAccount } from '../net/account';
import { leaveRoom, request } from '../net/socket';
import { getName, saveName } from '../net/storage';

const MODES: Record<string, { label: string; icon: LucideIcon }> = {
  local: { label: 'Sullo stesso dispositivo', icon: Users },
  cpu: { label: 'Contro il computer', icon: Bot },
};

export function GamePage() {
  const { gameId } = useParams();
  const game = findGame(gameId);
  const navigate = useNavigate();
  const account = useAccount();
  const [guestName, setName] = useState(getName());
  // With an account you always play as your username.
  const name = account ? account.username : guestName;
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(leaveRoom, []);

  if (!game) return <p>Gioco non trovato.</p>;

  async function create() {
    if (!game || !name.trim()) return;
    if (!account) saveName(name);
    setBusy(true);
    const res = await request((s) => s.emitWithAck('room:create', { gameId: game.id, name }));
    setBusy(false);
    if (res.ok) navigate(`/room/${res.code}`);
    else setError(res.error);
  }

  function join(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || !code.trim()) return;
    if (!account) saveName(name);
    navigate(`/room/${code.trim().toUpperCase()}`);
  }

  return (
    <>
      <h1 className="with-icon">
        <game.icon size={30} /> {game.name}
      </h1>
      <p className="muted">{game.tagline}</p>
      {game.Rules && (
        <div className="rules-row">
          <RulesButton Rules={game.Rules} title={game.name} />
        </div>
      )}

      <section className="card stack">
        <h2>Gioca offline</h2>
        {game.localModes.map((m) => {
          const { label, icon: Icon } = MODES[m];
          return (
            <Link key={m} to={`/game/${game.id}/${m}`} className="btn">
              <Icon size={20} /> {label}
            </Link>
          );
        })}
      </section>

      <section className="card stack">
        <h2 className="with-icon">
          <Globe size={20} /> Gioca online
        </h2>
        <p className="hint">Le partite online assegnano punti: vittoria 3, pareggio 1.</p>
        {account ? (
          <p>
            Giochi come <strong>{account.username}</strong>
          </p>
        ) : (
          <>
            <label htmlFor="name">Il tuo nome</label>
            <input id="name" value={guestName} maxLength={20} onChange={(e) => setName(e.target.value)} />
          </>
        )}
        <button className="btn primary" onClick={create} disabled={!name.trim() || busy}>
          Crea una stanza
        </button>
        <form className="row" onSubmit={join}>
          <input
            placeholder="CODICE"
            value={code}
            maxLength={4}
            className="code-input"
            onChange={(e) => setCode(e.target.value.toUpperCase())}
          />
          <button className="btn" disabled={!name.trim() || code.trim().length < 4}>
            Entra
          </button>
          <button
            type="button"
            className="btn"
            title="Guarda la partita su questo schermo, senza giocare"
            disabled={code.trim().length < 4}
            onClick={() => navigate(`/watch/${code.trim().toUpperCase()}`)}
          >
            <Tv size={18} /> Guarda
          </button>
        </form>
        {error && <p className="error">{error}</p>}
      </section>
    </>
  );
}
