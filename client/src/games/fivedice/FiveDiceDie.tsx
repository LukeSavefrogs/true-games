import { ph, t } from '@lingui/core/macro';
import { DieFace } from '../../components/dice';
import { Button } from '../../components/ui/Button';

interface DieProps {
  value: number;
  held: boolean;
  rolling: boolean;
  /** The die can be locked or unlocked now. */
  canHold: boolean;
  onToggle: () => void;
}

/** A die on the tray: tap it to lock it (or unlock it). */
export function Die({ value, held, rolling, canHold, onToggle }: DieProps) {
  return (
    <Button
      className={`fd-slot ${held ? 'held' : ''}`}
      disabled={!canHold}
      aria-pressed={held}
      onClick={(e) => {
        // The tray around the dice rolls them: a tap on a die only locks it.
        e.stopPropagation();
        onToggle();
      }}
      aria-label={held ? t`Dado ${ph({ n: value })}: bloccato` : t`Dado ${ph({ n: value })}`}
    >
      <span className={`fd-ribbon ${held ? '' : 'off'}`} aria-hidden>
        {t`BLOCCATO`}
      </span>
      <DieFace value={value} rolling={rolling && !held} />
    </Button>
  );
}
