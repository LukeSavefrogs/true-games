import { Trans } from '@lingui/react/macro';
import { ph, t } from '@lingui/core/macro';
import { TOURNAMENT_BONUS, TOURNAMENT_SIZES, type TournamentSize } from '@veroplay/shared';
import { ArrowLeft, Globe, Network } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useSuspendedConfirm } from '../components/SuspendedGuard';
import { tError } from '../i18n';
import { useAccount } from '../net/account';
import { leaveIdleRoom } from '../net/activeGame';
import { request } from '../net/socket';
import { getName, saveName } from '../net/storage';
import { GamePicker } from './TournamentParts';

/** Tournament setup: the game and how many players; the rules are chosen in the room. */
export function TournamentPage() {
  const navigate = useNavigate();
  const account = useAccount();
  const [gameId, setGameId] = useState<string | null>(null);
  const [size, setSize] = useState<TournamentSize>(6);
  const [guestName, setName] = useState(getName());
  const name = account ? account.username : guestName;
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Creating a room ends the single-player games left halfway, once confirmed.
  const suspended = useSuspendedConfirm();

  useEffect(leaveIdleRoom, []);

  async function create() {
    if (!name.trim() || !gameId) return;
    if (!account) saveName(name);
    setBusy(true);
    const res = await request((s) => s.emitWithAck('room:create', { gameId, name, tournament: { size } }));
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
    <div className="form-page tournament-page">
      <div className="room-head">
        <Link to="/games" className="back">
          <ArrowLeft size={18} /> {t`Giochi`}
        </Link>
      </div>
      <h1 className="with-icon">
        <Network size={30} /> {t`Torneo`}
      </h1>
      <p className="muted">{t`Sfide uno contro uno a eliminazione diretta, online: chi perde esce, chi vince va avanti fino alla finale.`}</p>

      <div className="tournament-setup">
        <section className="card stack">
          <h2>{t`Scegli il gioco`}</h2>
          <GamePicker selected={gameId} onPick={setGameId} />
        </section>

        <div className="tournament-side">
          <section className="card stack">
            <h2>{t`Quanti giocatori?`}</h2>
            <div className="segmented" role="group" aria-label={t`Quanti giocatori?`}>
              {TOURNAMENT_SIZES.map((n) => (
                <button
                  key={n}
                  className={n === size ? 'active' : ''}
                  aria-pressed={n === size}
                  onClick={() => setSize(n)}
                >
                  {n}
                </button>
              ))}
            </div>
            <ul className="marathon-rules">
              <li>{t`Il tabellone è a sorte: due giocatori saltano il primo turno.`}</li>
              <li>{t`In caso di pareggio si rigioca; dopo 3 pareggi decide la sorte.`}</li>
              <li>
                {t`Ogni partita dà i suoi punti, e chi vince il torneo guadagna un bonus: +${ph({ bonus6: TOURNAMENT_BONUS[6] })} con 6 giocatori, +${ph({ bonus14: TOURNAMENT_BONUS[14] })} con 14, se le sue partite durano in media almeno un minuto.`}
              </li>
            </ul>
          </section>

          <section className="card stack">
            <h2 className="with-icon">
              <Globe size={20} /> {t`Gioca online`}
            </h2>
            {account ? (
              <p>
                <Trans>
                  Giochi come <strong>{account.username}</strong>
                </Trans>
              </p>
            ) : (
              <>
                <label htmlFor="name">{t`Il tuo nome`}</label>
                <input id="name" value={guestName} maxLength={20} onChange={(e) => setName(e.target.value)} />
              </>
            )}
            <button
              className="btn primary"
              onClick={() => suspended.ask(() => void create())}
              disabled={!name.trim() || !gameId || busy}
            >
              {t`Crea una stanza`}
            </button>
            {!gameId && <p className="hint">{t`Prima scegli il gioco.`}</p>}
            <form className="row" onSubmit={join}>
              <input
                placeholder={t`CODICE`}
                value={code}
                maxLength={4}
                className="code-input"
                onChange={(e) => setCode(e.target.value.toUpperCase())}
              />
              <button className="btn" disabled={!name.trim() || code.trim().length < 4}>
                {t`Entra`}
              </button>
            </form>
            {error && <p className="error">{error}</p>}
          </section>
        </div>
      </div>
      {suspended.dialog}
    </div>
  );
}
