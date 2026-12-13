import type { GameOption, GameOptions } from '@veroplay/shared';

interface Props {
  defs: readonly GameOption[];
  values: GameOptions;
  /** If missing, the variants are read-only (for non-hosts). */
  onChange?: (next: GameOptions) => void;
}

/** Game rule variants: on/off toggles, or a list for those with choices. */
export function GameOptionsForm({ defs, values, onChange }: Props) {
  const shown = defs.filter((o) => o.shownIf?.(values) ?? true);
  if (shown.length === 0) return null;
  return (
    <fieldset className="game-options">
      <legend>Regole</legend>
      {shown.map((o) =>
        o.choices ? (
          <label key={o.id} className="game-option choice">
            <span>
              {o.label}
              {o.description && <small className="muted">{o.description}</small>}
            </span>
            <select
              value={String(values[o.id] ?? o.default)}
              disabled={!onChange}
              onChange={(e) => onChange?.({ ...values, [o.id]: e.target.value })}
            >
              {o.choices.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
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
              {o.label}
              {o.description && <small className="muted">{o.description}</small>}
            </span>
          </label>
        ),
      )}
    </fieldset>
  );
}
