import { t, ph } from '@lingui/core/macro';
import { Check, Swords, X } from 'lucide-react';
import { useNavigate } from 'react-router';
import { findGame } from '../games';
import { tr } from '../i18n';
import { answerInvite, dismissDeclined, useFriends } from '../net/friends';
import { Avatar } from './Avatar';
import { Button } from './ui/Button';

/** Invites from friends, on any page, and friends who turned yours down. */
export function InviteToasts() {
  const { invites, declined, playing } = useFriends();
  const navigate = useNavigate();
  return (
    <>
      {invites.map((invite) => {
        const game = tr(findGame(invite.gameId)?.name ?? invite.gameId);
        const name = invite.from.name;
        return (
          <div key={invite.code} className="toast">
            <Avatar id={invite.from.avatar} name={name} size={36} />
            <span className="toast-text">
              <b className="with-icon">
                <Swords size={16} />{' '}
                {invite.marathon
                  ? t`${ph({ name })} challenges you to a marathon`
                  : invite.tournament
                    ? t`${ph({ name })} invites you to a ${ph({ game })} tournament`
                    : invite.team
                      ? t`${ph({ name })} wants you on their team at ${ph({ game })}`
                      : t`${ph({ name })} challenges you to ${ph({ game })}`}
              </b>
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
          </div>
        );
      })}
      {declined.length > 0 && (
        <div className="toast">
          <span className="toast-text">
            {declined.map((name) => (
              <span key={name}>{t`${ph({ name })} declined the invite`}</span>
            ))}
          </span>
          <Button className="icon-btn" onClick={dismissDeclined} aria-label={t`Close`}>
            <X size={18} />
          </Button>
        </div>
      )}
    </>
  );
}
