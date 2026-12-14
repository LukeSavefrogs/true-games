import { ph, plural, t } from '@lingui/core/macro';
import { AVATARS, type MissionCategory, type MissionStatus } from '@veroplay/shared';
import { CalendarCheck, CircleCheck, Medal, Timer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { tr } from '../i18n';
import { Avatar } from './Avatar';
import { CollapsibleCard } from './CollapsibleCard';
import { missionText } from './missionRules';
import { formatMinutes } from './unlock';

/** Avatar unlocked by each mission. */
const AVATAR_OF = new Map(AVATARS.flatMap((a) => (a.unlock.kind === 'mission' ? [[a.unlock.missionId, a] as const] : [])));

const TABS: { id: MissionCategory; icon: typeof Medal }[] = [
  { id: 'daily', icon: CalendarCheck },
  { id: 'achievement', icon: Medal },
  { id: 'challenge', icon: Timer },
];

const tabName = (id: MissionCategory) =>
  id === 'daily' ? t`Giornaliere` : id === 'achievement' ? t`Traguardi` : t`Sfide a tempo`;

/** Minutes to the next UTC midnight, when the daily missions change. */
const minutesToReset = () => {
  const now = new Date();
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return Math.max(1, Math.ceil((next - now.getTime()) / 60_000));
};

interface Props {
  /** Null while loading. */
  missions: MissionStatus[] | null;
  /** Asks for fresh missions (e.g. when the day changes). */
  onReload: () => void;
}

/** Missions of the profile: daily ones, achievements and timed challenges, with their progress and reward. */
export function Missions({ missions, onReload }: Props) {
  const [tab, setTab] = useState<MissionCategory>('daily');
  const [reset, setReset] = useState(minutesToReset);

  // Countdown to the new daily missions, then fetches them.
  useEffect(() => {
    let last = minutesToReset();
    const timer = setInterval(() => {
      const left = minutesToReset();
      if (left > last) onReload();
      last = left;
      setReset(left);
    }, 30_000);
    return () => clearInterval(timer);
  }, [onReload]);

  const shown = (missions ?? [])
    .filter((m) => m.category === tab)
    // Achievements and challenges in progress first; daily ones keep their order.
    .sort((a, b) => (tab === 'daily' ? 0 : Number(a.done) - Number(b.done)));
  const count = (category: MissionCategory) => {
    const list = (missions ?? []).filter((m) => m.category === category);
    return `${list.filter((m) => m.done).length}/${list.length}`;
  };

  return (
    <CollapsibleCard id="missions" className="missions" title={t`Missioni`}>
      <p className="hint">{t`Completa le missioni giocando online: ogni missione dà punti extra per il livello, le più difficili anche un avatar.`}</p>
      <div className="segmented" role="tablist">
        {TABS.map(({ id, icon: Icon }) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>
            <Icon size={16} /> {tabName(id)} {missions && <small>{count(id)}</small>}
          </button>
        ))}
      </div>
      {tab === 'daily' && <p className="hint">{t`Nuove missioni tra ${ph({ time: formatMinutes(reset) })}`}</p>}
      {!missions ? (
        <p className="muted">{t`Caricamento…`}</p>
      ) : (
        <ul className="mission-list">
          {shown.map((m) => (
            <Mission key={m.id} mission={m} />
          ))}
        </ul>
      )}
    </CollapsibleCard>
  );
}

function Mission({ mission: m }: { mission: MissionStatus }) {
  const avatar = AVATAR_OF.get(m.id);
  const text = missionText(m.goal);
  return (
    <li className={`mission ${m.done ? 'done' : ''}`}>
      <div className="mission-head">
        <span className="mission-text">{text}</span>
        {m.done ? (
          <span className="mission-state">
            <CircleCheck size={16} /> {t`Completata`}
          </span>
        ) : (
          <span className="mission-state muted">{t`In corso`}</span>
        )}
      </div>
      <span
        className="mission-track"
        role="progressbar"
        aria-label={text}
        aria-valuemin={0}
        aria-valuemax={m.target}
        aria-valuenow={m.current}
      >
        <span style={{ width: `${(m.current / m.target) * 100}%` }} />
      </span>
      <div className="mission-foot">
        <small className="muted">
          {m.goal.kind === 'playtime' ? t`${ph({ current: m.current })}/${ph({ target: m.target })} min` : `${m.current}/${m.target}`}
        </small>
        <span className="mission-reward">
          {plural(m.reward, { one: '+# punto', other: '+# punti' })}
          {avatar && (
            <span className="mission-avatar" title={t`Sblocca l'avatar ${ph({ name: tr(avatar.name) })}`}>
              <Avatar id={avatar.id} name={tr(avatar.name)} size={22} />
              {t`Avatar ${ph({ name: tr(avatar.name) })}`}
            </span>
          )}
        </span>
      </div>
    </li>
  );
}
