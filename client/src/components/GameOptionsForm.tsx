import type { GameOption, GameOptions } from '@veroplay/shared';

interface Props {
  defs: readonly GameOption[];
  values: GameOptions;
  /** Se manca, le varianti sono solo da leggere (chi non è host). */
  onChange?: (next: GameOptions) => void;
}

/** Varianti di regola del gioco, come interruttori sì/no. */
export function GameOptionsForm({ defs, values, onChange }: Props) {
  if (defs.length === 0) return null;
  return (
    <fieldset className="game-options">
      <legend>Regole</legend>
      {defs.map((o) => (
        <label key={o.id} className="game-option">
          <input
            type="checkbox"
            checked={values[o.id] ?? o.default}
            disabled={!onChange}
            onChange={(e) => onChange?.({ ...values, [o.id]: e.target.checked })}
          />
          <span>
            {o.label}
            {o.description && <small className="muted">{o.description}</small>}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
