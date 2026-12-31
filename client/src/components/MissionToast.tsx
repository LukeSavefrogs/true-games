import { ph, plural, t } from '@lingui/core/macro';
import { getMission, type MissionDef } from '@veroplay/shared';
import { Medal, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { tr } from '../i18n';
import { socket } from '../net/socket';
import { Avatar } from './Avatar';
import { useResultHeld } from './heldResult';
import { AVATAR_OF } from './Missions';
import { missionText } from './missionRules';
import { Button } from './ui/Button';

const SHOWN_MS = 8000;
/** Missions listed one by one; the others are only counted. */
const MAX_LISTED = 3;

function title(missions: MissionDef[]) {
  if (missions.length > 1)
    return plural(missions.length, { one: '# mission completed!', other: '# missions completed!' });
  const { category } = missions[0];
  return category === 'achievement' || category === 'solo' ? t`Milestone reached!` : t`Mission completed!`;
}

/** The missions just completed, on any page, with their reward. Closes by itself. */
export function MissionToast() {
  const [missions, setMissions] = useState<MissionDef[]>([]);
  // Not before the last move has been shown: "Win a game" would give the result away.
  const held = useResultHeld();

  useEffect(() => {
    const changed = ({ completed }: { completed: string[] }) => {
      const done = completed.flatMap((id) => getMission(id) ?? []);
      if (done.length > 0)
        setMissions((shown) => [...shown, ...done.filter((m) => !shown.some((other) => other.id === m.id))]);
    };
    socket.on('missions:changed', changed);
    return () => void socket.off('missions:changed', changed);
  }, []);

  useEffect(() => {
    if (held || missions.length === 0) return;
    const timer = setTimeout(() => setMissions([]), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [held, missions]);

  if (held || missions.length === 0) return null;
  const more = missions.length - MAX_LISTED;
  return (
    <div className="toast mission-toast">
      <Medal size={28} aria-hidden />
      <span className="toast-text">
        <b>{title(missions)}</b>
        {missions.slice(0, MAX_LISTED).map((m) => {
          const avatar = AVATAR_OF.get(m.id);
          return (
            <span key={m.id}>
              {missionText(m.goal)}
              <span className="mission-reward">
                {plural(m.reward, { one: '+# point', other: '+# points' })}
                {avatar && (
                  <span className="mission-avatar">
                    <Avatar id={avatar.id} name={tr(avatar.name)} size={22} />
                    {t`Avatar ${ph({ name: tr(avatar.name) })}`}
                  </span>
                )}
              </span>
            </span>
          );
        })}
        {more > 0 && <span>{plural(more, { one: 'and # more', other: 'and # more' })}</span>}
      </span>
      <Button className="icon-btn" onClick={() => setMissions([])} aria-label={t`Close`}>
        <X size={18} />
      </Button>
    </div>
  );
}
