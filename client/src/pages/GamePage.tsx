import { Bot, Globe, Tv, Users, type LucideIcon } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { msg, POINTS } from '@veroplay/shared';
import { Link, useNavigate, useParams } from 'react-router';
import { findGame } from '../games';
import { t, tError } from '../i18n';
import { useAccount } from '../net/account';
import { leaveRoom, request } from '../net/socket';
import { getName, saveName } from '../net/storage';

const MODES: Record<string, { label: string; icon: LucideIcon }> = {
  local: { label: msg('Sullo stesso dispositivo'), icon: Users },
  cpu: { label: msg('Contro il computer'), icon: Bot },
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

  if (!game) return <p>{t('Gioco non trovato.')}</p>;

  async function create() {
    if (!game || !name.trim()) return;
    if (!account) saveName(name);
    setBusy(true);
    const res = await request((s) => s.emitWithAck('room:create', { gameId: game.id, name }));
    setBusy(false);
    if (res.ok) navigate(`/room/${res.code}`);
    else setError(tError(res));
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
        <game.icon size={30} /> {t(game.name)}
      </h1>
      <p className="muted">{t(game.tagline)}</p>

      <section className="card stack">
        <h2>{t('Gioca offline')}</h2>
        {game.localModes.map((m) => {
          const { label, icon: Icon } = MODES[m];
          return (
            <Link key={m} to={`/game/${game.id}/${m}`} className="btn">
              <Icon size={20} /> {t(label)}
            </Link>
          );
        })}
      </section>

      <section className="card stack">
        <h2 className="with-icon">
          <Globe size={20} /> {t('Gioca online')}
        </h2>
        <p className="hint">
          {t('Le partite online assegnano punti: vittoria {win}, pareggio {draw}.', { win: POINTS.win, draw: POINTS.draw })}
        </p>
        {account ? (
          <p>
            {/* The name is in bold: the sentence is split around its placeholder. */}
            {t('Giochi come {name}').split('{name}').flatMap((part, i) =>
              i === 0 ? [part] : [<strong key={i}>{account.username}</strong>, part],
            )}
          </p>
        ) : (
          <>
            <label htmlFor="name">{t('Il tuo nome')}</label>
            <input id="name" value={guestName} maxLength={20} onChange={(e) => setName(e.target.value)} />
          </>
        )}
        <button className="btn primary" onClick={create} disabled={!name.trim() || busy}>
          {t('Crea una stanza')}
        </button>
        <form className="row" onSubmit={join}>
          <input
            placeholder={t('CODICE')}
            value={code}
            maxLength={4}
            className="code-input"
            onChange={(e) => setCode(e.target.value.toUpperCase())}
          />
          <button className="btn" disabled={!name.trim() || code.trim().length < 4}>
            {t('Entra')}
          </button>
          <button
            type="button"
            className="btn"
            title={t('Guarda la partita su questo schermo, senza giocare')}
            disabled={code.trim().length < 4}
            onClick={() => navigate(`/watch/${code.trim().toUpperCase()}`)}
          >
            <Tv size={18} /> {t('Guarda')}
          </button>
        </form>
        {error && <p className="error">{error}</p>}
      </section>
    </>
  );
}
