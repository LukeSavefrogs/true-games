import { t, ph } from '@lingui/core/macro';
import type { GameInvite } from '@veroplay/shared';
import { Check, Swords, X } from 'lucide-react';
import { useNavigate } from 'react-router';
import { findGame } from '../games';
import { tr } from '../i18n';
import { answerInvite, dismissDeclined, useFriends } from '../net/friends';
import { Avatar } from './Avatar';
import { Button } from './ui/Button';
import { ToastClose, ToastDescription, ToastTitle, useNotices } from './ui/Toasts';

/** Invites from friends, on any page, and friends who turned yours down. */
export function InviteToasts() {
  const { invites, declined } = useFriends();
  useNotices([
    ...invites.map((invite) => ({
      id: `invite:${invite.code}`,
      about: invite,
      keepOnSwipe: true,
      content: <InviteContent invite={invite} />,
      // With Esc.
      onClose: () => answerInvite(invite, false),
    })),
    ...(declined.length > 0
      ? [{ id: 'declined', about: declined, content: <Declined names={declined} />, onClose: dismissDeclined }]
      : []),
  ]);
  return null;
}

function InviteContent({ invite }: { invite: GameInvite }) {
  const { playing } = useFriends();
  const navigate = useNavigate();
  const game = tr(findGame(invite.gameId)?.name ?? invite.gameId);
  const name = invite.from.name;
  return (
    <>
      <Avatar id={invite.from.avatar} name={name} size={36} />
      <span className="toast-text">
        <ToastTitle className="with-icon">
          <Swords size={16} />{' '}
          {invite.marathon
            ? t`${ph({ name })} challenges you to a marathon`
            : invite.tournament
              ? t`${ph({ name })} invites you to a ${ph({ game })} tournament`
              : invite.team
                ? t`${ph({ name })} wants you on their team at ${ph({ game })}`
                : t`${ph({ name })} challenges you to ${ph({ game })}`}
        </ToastTitle>
      </span>
      <span className="toast-actions">
        <Button
          className="btn small primary"
          disabled={playing}
          title={playing ? t`Finish the game in progress first` : undefined}
          onClick={() => {
            answerInvite(invite, true);
            navigate(`/room/${invite.code}`);
          }}
        >
          <Check size={16} /> {t`Accept`}
        </Button>
        <Button className="btn small" onClick={() => answerInvite(invite, false)}>
          <X size={16} /> {t`Decline`}
        </Button>
      </span>
    </>
  );
}

function Declined({ names }: { names: string[] }) {
  return (
    <>
      <ToastDescription className="toast-text">
        {names.map((name) => (
          <span key={name}>{t`${ph({ name })} declined the invite`}</span>
        ))}
      </ToastDescription>
      <ToastClose />
    </>
  );
}
