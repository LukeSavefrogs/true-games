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
                  ? t`${ph({ name })} ti sfida a una maratona`
                  : invite.tournament
                    ? t`${ph({ name })} ti invita a un torneo di ${ph({ game })}`
                    : invite.team
                      ? t`${ph({ name })} ti vuole in squadra a ${ph({ game })}`
                      : t`${ph({ name })} ti sfida a ${ph({ game })}`}
              </b>
            </span>
            <span className="toast-actions">
              <Button
                className="btn small primary"
                disabled={playing}
                title={playing ? t`Finisci prima la partita in corso` : undefined}
                onClick={() => {
                  answerInvite(invite, true);
                  navigate(`/room/${invite.code}`);
                }}
              >
                <Check size={16} /> {t`Accetta`}
              </Button>
              <Button className="btn small" onClick={() => answerInvite(invite, false)}>
                <X size={16} /> {t`Rifiuta`}
              </Button>
            </span>
          </div>
        );
      })}
      {declined.length > 0 && (
        <div className="toast">
          <span className="toast-text">
            {declined.map((name) => (
              <span key={name}>{t`${ph({ name })} ha rifiutato l'invito`}</span>
            ))}
          </span>
          <Button className="icon-btn" onClick={dismissDeclined} aria-label={t`Chiudi`}>
            <X size={18} />
          </Button>
        </div>
      )}
    </>
  );
}
