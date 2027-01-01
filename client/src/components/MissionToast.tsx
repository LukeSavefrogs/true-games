import { plural, t } from '@lingui/core/macro';
import { getMission, type MissionDef } from '@veroplay/shared';
import { Medal } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { useAccount } from '../net/account';
import { useFriends } from '../net/friends';
import { useMidGame } from '../net/localPlay';
import { socket } from '../net/socket';
import { useResultHeld } from './heldResult';
import { missionText } from './missionRules';
import { ToastClose, ToastDescription, ToastLink, ToastTitle, useNotices } from './ui/Toasts';

const SHOWN_MS = 6000;

/** The missions just completed, on any page: one at a time, each in the place of the one before. */
export function MissionToast() {
  const [queue, setQueue] = useState<MissionDef[]>([]);
  // Not before the last move has been shown: "Win a game" would give the result away.
  // One already on the screen stays: it's about an earlier game.
  const held = useResultHeld();
  const [shown, setShown] = useState<MissionDef>();
  const first = queue[0];
  const mission = held && first !== shown ? undefined : first;
  if (mission !== shown) setShown(mission);

  useEffect(() => {
    const changed = ({ completed }: { completed: string[] }) => {
      const done = completed.flatMap((id) => getMission(id) ?? []);
      if (done.length > 0)
        setQueue((queue) => [...queue, ...done.filter((m) => !queue.some((other) => other.id === m.id))]);
    };
    socket.on('missions:changed', changed);
    return () => void socket.off('missions:changed', changed);
  }, []);

  useNotices(
    mission
      ? [
          {
            id: `mission:${mission.id}`,
            about: mission,
            className: 'mission-toast',
            timeout: SHOWN_MS,
            // The next one waits for this one to be gone, to take its place.
            onRemoved: () => setQueue((queue) => queue.filter((m) => m !== mission)),
            content: <MissionContent mission={mission} />,
          },
        ]
      : [],
  );
  return null;
}

function MissionContent({ mission }: { mission: MissionDef }) {
  const account = useAccount();
  const online = useFriends().playing;
  const playing = useMidGame() || online;
  const navigate = useNavigate();
  const { id, category, goal } = mission;
  return (
    <>
      <Medal size={28} aria-hidden />
      <span className="toast-text">
        <ToastTitle>
          {category === 'achievement' || category === 'solo' ? t`Milestone reached!` : t`Mission completed!`}{' '}
          <span className="mission-reward">{plural(mission.reward, { one: '+# point', other: '+# points' })}</span>
        </ToastTitle>
        <ToastDescription>{missionText(goal)}</ToastDescription>
        {/* Guests have no profile, where the missions are. */}
        {account && (
          <ToastLink
            disabled={playing}
            title={playing ? t`Finish the game in progress first` : undefined}
            onClick={() => navigate('/account', { state: { mission: id } })}
          >
            {t`Go to the mission`}
          </ToastLink>
        )}
      </span>
      <ToastClose />
    </>
  );
}
