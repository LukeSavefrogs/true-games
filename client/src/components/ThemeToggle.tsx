import { msg } from '@veroplay/shared';
import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { t } from '../i18n';
import { applyTheme, getThemePref, type ThemePref } from '../theme';

const NEXT: Record<ThemePref, ThemePref> = { system: 'light', light: 'dark', dark: 'system' };
const ICON: Record<ThemePref, LucideIcon> = { system: Monitor, light: Sun, dark: Moon };
const LABEL: Record<ThemePref, string> = { system: msg('Tema: sistema'), light: msg('Tema: giorno'), dark: msg('Tema: notte') };

export function ThemeToggle() {
  const [pref, setPref] = useState(getThemePref);
  const Icon = ICON[pref];
  function cycle() {
    const next = NEXT[pref];
    applyTheme(next);
    setPref(next);
  }
  return (
    <button className="theme-toggle" onClick={cycle} title={t(LABEL[pref])} aria-label={t(LABEL[pref])}>
      <Icon size={18} />
    </button>
  );
}
