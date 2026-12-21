import { t } from '@lingui/core/macro';
import type { GameOption, GameOptions } from '@veroplay/shared';
import { tr } from '../i18n';

interface Props {
  defs: readonly GameOption[];
  values: GameOptions;
  /** If missing, the variants are read-only (for non-hosts). */
  onChange?: (next: GameOptions) => void;
  /** Players in the room: some variants depend on them. */
  players?: number;
}

/** Game rule variants: on/off toggles, or a list for those with choices. */
export function GameOptionsForm({ defs, values, onChange, players }: Props) {
  const shown = defs.filter((o) => o.shownIf?.(values, players) ?? true);
  if (shown.length === 0) return null;
  return (
    <fieldset className="game-options">
      <legend>{t`Regole`}</legend>
      {shown.map((o) =>
        o.choices ? (
          <label key={o.id} className="game-option choice">
            <span>
              {tr(o.label)}
              {o.description && <small className="muted">{tr(o.description)}</small>}
            </span>
            <select
              value={String(values[o.id] ?? o.default)}
              disabled={!onChange}
              onChange={(e) => onChange?.({ ...values, [o.id]: e.target.value })}
            >
              {o.choices.map((c) => (
                <option key={c.value} value={c.value}>
                  {tr(c.label)}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <label key={o.id} className="game-option">
            <input
              type="checkbox"
              checked={values[o.id] === true || (values[o.id] === undefined && o.default === true)}
              disabled={!onChange}
              onChange={(e) => onChange?.({ ...values, [o.id]: e.target.checked })}
            />
            <span>
              {tr(o.label)}
              {o.description && <small className="muted">{tr(o.description)}</small>}
            </span>
          </label>
        ),
      )}
    </fieldset>
  );
}
