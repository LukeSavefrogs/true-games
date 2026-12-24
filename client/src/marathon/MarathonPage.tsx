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
    // Games with words (e.g. Hangman) are played in the host's language.
    request((s) => s.emitWithAck('room:create', { gameId: '', name, marathon: { length, lang: getLang() } }));

  return (
    <div className="form-page">
      <div className="room-head">
        <Link to="/games" className="back">
          <ArrowLeft size={18} /> {t`Games`}
        </Link>
      </div>
      <h1 className="with-icon">
        <Trophy size={30} /> {t`Marathon`}
      </h1>
      <p className="muted">{t`A multi-game challenge for two players: take turns picking the games, whoever wins the most wins.`}</p>

      <section className="card stack">
        <h2>{t`How many games?`}</h2>
        <Choice
          className="segmented marathon-length"
          label={t`How many games?`}
          options={MARATHON_LENGTHS.map((n) => ({ value: n, label: <>{t`Best of ${ph({ n })}`}</> }))}
          value={length}
          onChange={setLength}
        />
        <ul className="marathon-rules">
          <li>{t`You take turns picking a game until the queue is full.`}</li>
          <li>{t`Online, whoever picks a game also chooses its rules; on the same device the standard ones are used.`}</li>
          <li>{t`The games are played in order: whoever wins most of them wins the marathon.`}</li>
          <li>
            {t`Online every game gives its points, and the marathon's winner earns a bonus: +${ph({ bonus3: MARATHON_BONUS[3] })} for 3 games, +${ph({ bonus5: MARATHON_BONUS[5] })} for 5, if the games last at least a minute on average.`}
          </li>
        </ul>
      </section>

      <section className="card stack">
        <h2>{t`Play offline`}</h2>
        <Link to={`/marathon/local/${length}`} className="btn">
          <Users size={20} /> {t`On the same device`}
        </Link>
      </section>

      <OnlinePlay create={create} />
    </div>
  );
}
