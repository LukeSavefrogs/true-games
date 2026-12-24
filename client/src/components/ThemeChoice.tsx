import type { MessageDescriptor } from '@lingui/core';
import { msg, t } from '@lingui/core/macro';

import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { Choice } from './ui/Choice';
import { tr } from '../i18n';
import { applyTheme, getThemePref, type ThemePref } from '../theme';

const PREFS: ThemePref[] = ['light', 'system', 'dark'];
const ICON: Record<ThemePref, LucideIcon> = { system: Monitor, light: Sun, dark: Moon };
const LABEL: Record<ThemePref, MessageDescriptor> = {
  system: msg`Theme: system`,
  light: msg`Theme: light`,
  dark: msg`Theme: dark`,
};

/** Day / system / night switch. */
export function ThemeChoice() {
  const [pref, setPref] = useState(getThemePref);
  return (
    <Choice
      label={t`Theme`}
      options={PREFS.map((p) => {
        const Icon = ICON[p];
        return { value: p, label: <Icon size={16} />, name: tr(LABEL[p]) };
      })}
      value={pref}
      onChange={(p) => {
        applyTheme(p);
        setPref(p);
      }}
    />
  );
}
