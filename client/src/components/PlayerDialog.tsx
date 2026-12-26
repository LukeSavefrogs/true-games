import { t } from '@lingui/core/macro';
import type { PlayerInfo } from '@veroplay/shared';
import { Crown, WifiOff } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { Avatar } from './Avatar';
import { Dialog } from './Dialog';
import { PlayerTitle } from './PlayerTitle';
import './playerDialog.css';

export interface ShownPlayer extends Partial<Omit<PlayerInfo, 'name'>> {
  name: string;
  /** Their color in the game. */
  color: string;
  you?: boolean;
  host?: boolean;
}

/**
 * Who a player is, with what the game says about them (`children`): for the places
 * that only have room for a face, where two players can look alike.
 */
export function PlayerDialog({
  player,
  onClose,
  children,
}: {
  player: ShownPlayer;
  onClose: () => void;
  children?: ReactNode;
}) {
  return (
    <Dialog
      title={player.name}
      className="player-dialog"
      onClose={onClose}
      heading={
        <div className="player-dialog-head" style={{ '--seat': player.color } as CSSProperties}>
          <Avatar id={player.avatar} name={player.name} size={52} frame={player.frame} />
          <div>
            <h2>
              {player.name}
              {player.you && player.name !== t`You` && <small> {t`(you)`}</small>}
              {player.host && <Crown size={16} className="crown" aria-label={t`Host`} />}
            </h2>
            <PlayerTitle id={player.title} />
            {player.connected === false && (
              <span className="muted with-icon">
                <WifiOff size={14} /> {t`Disconnected`}
              </span>
            )}
          </div>
        </div>
      }
    >
      {children}
    </Dialog>
  );
}
