import type { MessageDescriptor } from '@lingui/core';
import { msg, t } from '@lingui/core/macro';

import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { tr } from '../i18n';
import { applyTheme, getThemePref, type ThemePref } from '../theme';

const PREFS: ThemePref[] = ['light', 'system', 'dark'];
const ICON: Record<ThemePref, LucideIcon> = { system: Monitor, light: Sun, dark: Moon };
const LABEL: Record<ThemePref, MessageDescriptor> = {
  system: msg`Tema: sistema`,
  light: msg`Tema: giorno`,
  dark: msg`Tema: notte`,
};

/** Day / system / night switch. */
export function ThemeChoice() {
  const [pref, setPref] = useState(getThemePref);
  return (
    <div className="segmented" role="group" aria-label={t`Tema`}>
      {PREFS.map((p) => {
        const Icon = ICON[p];
        return (
          <button
            key={p}
            type="button"
            className={p === pref ? 'active' : undefined}
            aria-pressed={p === pref}
            aria-label={tr(LABEL[p])}
            title={tr(LABEL[p])}
            onClick={() => {
              applyTheme(p);
              setPref(p);
            }}
          >
            <Icon size={16} />
          </button>
        );
      })}
    </div>
  );
}
