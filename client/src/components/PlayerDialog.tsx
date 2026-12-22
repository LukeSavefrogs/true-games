import { t } from '@lingui/core/macro';
import type { PlayerInfo } from '@veroplay/shared';
import { Crown, WifiOff, X } from 'lucide-react';
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { Avatar } from './Avatar';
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
  player: ShownPlayer | null;
  onClose: () => void;
  children?: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const open = player !== null;
  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);
  return (
    <dialog
      ref={dialog}
      className="modal player-dialog"
      aria-label={player?.name}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      {player && (
        <>
          <div className="player-dialog-head" style={{ '--seat': player.color } as CSSProperties}>
            <Avatar id={player.avatar} name={player.name} size={52} frame={player.frame} />
            <div>
              <h2>
                {player.name}
                {player.you && player.name !== t`Tu` && <small> {t`(tu)`}</small>}
                {player.host && <Crown size={16} className="crown" aria-label={t`Host`} />}
              </h2>
              <PlayerTitle id={player.title} />
              {player.connected === false && (
                <span className="muted with-icon">
                  <WifiOff size={14} /> {t`Scollegato`}
                </span>
              )}
            </div>
            <button type="button" className="icon-btn" onClick={onClose} aria-label={t`Chiudi`}>
              <X size={18} />
            </button>
          </div>
          {children}
        </>
      )}
    </dialog>
  );
}
