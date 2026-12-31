import { plural, t } from '@lingui/core/macro';
import { getMission, type MissionDef } from '@veroplay/shared';
import { Medal, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { useAccount } from '../net/account';
import { useFriends } from '../net/friends';
import { useMidGame } from '../net/localPlay';
import { socket } from '../net/socket';
import { useResultHeld } from './heldResult';
import { missionText } from './missionRules';
import { Button } from './ui/Button';

const SHOWN_MS = 6000;

/** The missions just completed, on any page: one at a time, each in the place of the one before. */
export function MissionToast() {
  const [queue, setQueue] = useState<MissionDef[]>([]);
  // Not before the last move has been shown: "Win a game" would give the result away.
  const held = useResultHeld();
  const account = useAccount();
  const online = useFriends().playing;
  const playing = useMidGame() || online;
  const navigate = useNavigate();
  const mission = held ? undefined : queue[0];

  useEffect(() => {
    const changed = ({ completed }: { completed: string[] }) => {
      const done = completed.flatMap((id) => getMission(id) ?? []);
      if (done.length > 0)
        setQueue((queue) => [...queue, ...done.filter((m) => !queue.some((other) => other.id === m.id))]);
    };
    socket.on('missions:changed', changed);
    return () => void socket.off('missions:changed', changed);
  }, []);

  useEffect(() => {
    if (!mission) return;
    const timer = setTimeout(() => setQueue((queue) => queue.slice(1)), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [mission]);

  if (!mission) return null;
  const { id, category, goal } = mission;
  const next = () => setQueue((queue) => queue.slice(1));
  return (
    // The key makes each one pop up anew.
    <div key={id} className="toast mission-toast">
      <Medal size={28} aria-hidden />
      <span className="toast-text">
        <b>
          {category === 'achievement' || category === 'solo' ? t`Milestone reached!` : t`Mission completed!`}{' '}
          <span className="mission-reward">{plural(mission.reward, { one: '+# point', other: '+# points' })}</span>
        </b>
        <span>{missionText(goal)}</span>
      </span>
      <span className="toast-actions">
        {/* Guests have no profile, where the missions are. */}
        {account && (
          <Button
            className="btn small primary"
            disabled={playing}
            title={playing ? t`Finish the game in progress first` : undefined}
            onClick={() => {
              next();
              navigate('/account', { state: { mission: id } });
            }}
          >
            {t`Go to the mission`}
          </Button>
        )}
        <Button className="icon-btn" onClick={next} aria-label={t`Close`}>
          <X size={18} />
        </Button>
      </span>
    </div>
  );
}
