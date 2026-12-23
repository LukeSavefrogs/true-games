import { t } from '@lingui/core/macro';
import type { GameOption, GameOptions } from '@veroplay/shared';
import { tr } from '../i18n';
import { ChoiceCards } from './ui/ChoiceCards';
import { SelectField } from './ui/SelectField';
import { SwitchRow } from './ui/SwitchRow';
import { TextAreaField } from './ui/TextAreaField';

interface Props {
  defs: readonly GameOption[];
  values: GameOptions;
  /** If missing, the variants are read-only (for non-hosts). */
  onChange?: (next: GameOptions) => void;
  /** Players in the room: some variants depend on them. */
  players?: number;
}

/** Game rule variants: on/off toggles, a list (or cards) for those with choices, a field for those to write. */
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
        o.choices?.some((c) => c.steps) ? (
          <ChoiceCards
            key={o.id}
            label={text(o)}
            options={o.choices.map((c) => ({
              value: c.value,
              label: tr(c.label),
              tagline: c.tagline && tr(c.tagline),
              steps: (c.steps ?? []).map((s) => ({ icon: s.icon, text: tr(s.text) })),
            }))}
            value={String(values[o.id] ?? o.default)}
            onChange={onChange && ((value) => onChange({ ...values, [o.id]: value }))}
          />
        ) : o.text ? (
          <div key={o.id} className="game-option choice">
            {onChange ? (
              <TextAreaField
                label={text(o)}
                value={String(values[o.id] ?? o.default)}
                max={o.text.max}
                onChange={(value) => onChange({ ...values, [o.id]: value })}
              />
            ) : (
              <span>
                {tr(o.label)}: <b>{String(values[o.id] ?? 0)}</b>
              </span>
            )}
          </div>
        ) : o.choices ? (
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
