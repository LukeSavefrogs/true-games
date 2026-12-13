import { t } from '@lingui/core/macro';
import type { GameOption, GameOptions } from '@veroplay/shared';
import { tr } from '../i18n';

interface Props {
  defs: readonly GameOption[];
  values: GameOptions;
  /** If missing, the variants are read-only (for non-hosts). */
  onChange?: (next: GameOptions) => void;
}

/** Game rule variants, as on/off toggles. */
export function GameOptionsForm({ defs, values, onChange }: Props) {
  if (defs.length === 0) return null;
  return (
    <fieldset className="game-options">
      <legend>{t`Regole`}</legend>
      {defs.map((o) => (
        <label key={o.id} className="game-option">
          <input
            type="checkbox"
            checked={values[o.id] ?? o.default}
            disabled={!onChange}
            onChange={(e) => onChange?.({ ...values, [o.id]: e.target.checked })}
          />
          <span>
            {tr(o.label)}
            {o.description && <small className="muted">{tr(o.description)}</small>}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
