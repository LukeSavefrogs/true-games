import { ph, t } from '@lingui/core/macro';
import { MARATHON_BONUS, MARATHON_LENGTHS, type MarathonLength } from '@veroplay/shared';
import { ArrowLeft, Trophy, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Choice } from '../components/ui/Choice';
import { getLang } from '../i18n';
import { leaveIdleRoom } from '../net/activeGame';
import { request } from '../net/socket';
import { OnlinePlay } from '../components/OnlinePlay';
import './marathon.css';

/** Marathon setup: how many games, then on this device or online. */
export function MarathonPage() {
  const [length, setLength] = useState<MarathonLength>(3);

  useEffect(leaveIdleRoom, []);

  const create = (name: string) =>
    // Games with words (e.g. L'Impiccato) are played in the host's language.
    request((s) => s.emitWithAck('room:create', { gameId: '', name, marathon: { length, lang: getLang() } }));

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
        <Choice
          className="segmented marathon-length"
          label={t`Quante partite?`}
          options={MARATHON_LENGTHS.map((n) => ({ value: n, label: <>{t`Al meglio di ${ph({ n })}`}</> }))}
          value={length}
          onChange={setLength}
        />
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

      <OnlinePlay create={create} />
    </div>
  );
}
