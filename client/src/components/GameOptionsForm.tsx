import { t } from '@lingui/core/macro';
import type { GameOption, GameOptions } from '@veroplay/shared';
import { tr } from '../i18n';
import { SelectField } from './ui/SelectField';
import { SwitchRow } from './ui/SwitchRow';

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
  const text = (o: GameOption) => (
    <>
      {tr(o.label)}
      {o.description && <small className="muted">{tr(o.description)}</small>}
    </>
  );
  return (
    <fieldset className="game-options">
      <legend>{t`Regole`}</legend>
      {shown.map((o) =>
        o.choices ? (
          <div key={o.id} className="game-option choice">
            <SelectField
              label={text(o)}
              options={o.choices.map((c) => ({ value: c.value, label: tr(c.label) }))}
              value={String(values[o.id] ?? o.default)}
              disabled={!onChange}
              onChange={(value) => onChange?.({ ...values, [o.id]: value })}
            />
          </div>
        ) : (
          <SwitchRow
            key={o.id}
            checked={values[o.id] === true || (values[o.id] === undefined && o.default === true)}
            disabled={!onChange}
            onChange={(on) => onChange?.({ ...values, [o.id]: on })}
          >
            {text(o)}
          </SwitchRow>
        ),
      )}
    </fieldset>
  );
}
