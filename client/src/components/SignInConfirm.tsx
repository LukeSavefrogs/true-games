import { t } from '@lingui/core/macro';
import { useRef, useState } from 'react';
import { signInEndsGame } from '../net/activeGame';
import { LeaveGameDialog } from './LeaveGameDialog';

/**
 * For actions that log a guest in: `ask(run)` runs it, asking first if it
 * would lose their game in progress; `dialog` must be rendered.
 */
export function useSignInConfirm() {
  const [pending, setPending] = useState<{ run: () => void } | null>(null);
  const checking = useRef(false);

  async function ask(run: () => void) {
    if (checking.current) return;
    checking.current = true;
    const ends = await signInEndsGame();
    checking.current = false;
    if (ends) setPending({ run });
    else run();
  }

  const dialog = (
    <LeaveGameDialog
      open={!!pending}
      title={t`Lose the game in progress?`}
      message={t`You're playing as a guest: if you log in now, you leave the game and can't come back to it.`}
      hint={t`To keep it, finish the game first and then log in.`}
      leaveLabel={t`Log in anyway`}
      onStay={() => setPending(null)}
      onLeave={() => {
        setPending(null);
        pending?.run();
      }}
    />
  );
  return { ask, dialog };
}
