import { Trans } from '@lingui/react/macro';
import { ph, t } from '@lingui/core/macro';
import { MARATHON_BONUS, MARATHON_LENGTHS, type MarathonLength } from '@veroplay/shared';
import { ArrowLeft, Globe, Trophy, Users } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { getLang, tError } from '../i18n';
import { useAccount } from '../net/account';
import { leaveIdleRoom } from '../net/activeGame';
import { request } from '../net/socket';
import { getName, saveName } from '../net/storage';
import { useSuspendedConfirm } from '../components/SuspendedGuard';
import './marathon.css';

/** Marathon setup: how many games, then on this device or online. */
export function MarathonPage() {
  const navigate = useNavigate();
  const account = useAccount();
  const [length, setLength] = useState<MarathonLength>(3);
  const [guestName, setName] = useState(getName());
  const name = account ? account.username : guestName;
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Creating a room ends the single-player games left halfway, once confirmed.
  const suspended = useSuspendedConfirm();

  useEffect(leaveIdleRoom, []);

  async function create() {
    if (!name.trim()) return;
    if (!account) saveName(name);
    setBusy(true);
    // Games with words (e.g. L'Impiccato) are played in the host's language.
    const res = await request((s) =>
      s.emitWithAck('room:create', { gameId: '', name, marathon: { length, lang: getLang() } }),
    );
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
    <div className="form-page">
      <div className="room-head">
        <Link to="/games" className="back">
          <ArrowLeft size={18} /> {t`Giochi`}
        </Link>
      </div>
      <h1 className="with-icon">
        <Trophy size={30} /> {t`Maratona`}
      </h1>
      <p className="muted">{t`Una sfida a più giochi tra due giocatori: scegliete i giochi a turno, vince chi ne porta a casa di più.`}</p>

      <section className="card stack">
        <h2>{t`Quante partite?`}</h2>
        <div className="segmented marathon-length" role="group" aria-label={t`Quante partite?`}>
          {MARATHON_LENGTHS.map((n) => (
            <button
              key={n}
              className={n === length ? 'active' : ''}
              aria-pressed={n === length}
              onClick={() => setLength(n)}
            >
              {t`Al meglio di ${ph({ n })}`}
            </button>
          ))}
        </div>
        <ul className="marathon-rules">
          <li>{t`Ognuno sceglie un gioco a turno, finché la coda non è completa.`}</li>
          <li>{t`Online chi sceglie un gioco ne decide anche le regole; sullo stesso dispositivo si gioca con quelle standard.`}</li>
          <li>{t`I giochi si fanno in ordine: chi vince la maggioranza delle partite vince la maratona.`}</li>
          <li>
            {t`Online ogni partita dà i suoi punti, e chi vince la maratona guadagna un bonus: +${ph({ bonus3: MARATHON_BONUS[3] })} su 3 giochi, +${ph({ bonus5: MARATHON_BONUS[5] })} su 5, se le partite durano in media almeno un minuto.`}
          </li>
        </ul>
      </section>

      <section className="card stack">
        <h2>{t`Gioca offline`}</h2>
        <Link to={`/marathon/local/${length}`} className="btn">
          <Users size={20} /> {t`Sullo stesso dispositivo`}
        </Link>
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
          disabled={!name.trim() || busy}
        >
          {t`Crea una stanza`}
        </button>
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
      {suspended.dialog}
    </div>
  );
}
