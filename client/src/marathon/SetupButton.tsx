import { t } from '@lingui/core/macro';
import { useState, type ReactNode } from 'react';
import { LeaveGameDialog } from '../components/LeaveGameDialog';
import { isMidGame, useTableHere } from '../net/localPlay';
import { useMarathon } from './context';
import { Button } from '../components/ui/Button';

/**
 * Back to a local game's setup (players, rules): hidden in a marathon, which uses the standard ones.
 * Shown with the table, so it also marks the game as in progress (leaving asks first);
 * mid-game, it asks before throwing the game away too.
 */
export function SetupButton({
  onClick,
  label,
  className = '',
  children,
}: {
  onClick: () => void;
  /** Where `children` is an icon. */
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  useTableHere();
  const [confirm, setConfirm] = useState(false);
  if (useMarathon()) return null;
  return (
    <>
      <Button
        className={`btn ${className}`.trim()}
        aria-label={label}
        title={label}
        onClick={() => (isMidGame() ? setConfirm(true) : onClick())}
      >
        {children}
      </Button>
      <LeaveGameDialog
        open={confirm}
        title={t`Leave the game?`}
        onLeave={() => {
          setConfirm(false);
          onClick();
        }}
        onStay={() => setConfirm(false)}
        message={t`The game in progress will be lost.`}
        hint={null}
        leaveLabel={t`Give up`}
      />
    </>
  );
}
