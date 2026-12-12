import { useState } from 'react';
import { applyTheme, getThemePref, type ThemePref } from '../theme';

const NEXT: Record<ThemePref, ThemePref> = { system: 'light', light: 'dark', dark: 'system' };
const ICON: Record<ThemePref, string> = { system: '🖥️', light: '☀️', dark: '🌙' };
const LABEL: Record<ThemePref, string> = { system: 'Tema: sistema', light: 'Tema: giorno', dark: 'Tema: notte' };

export function ThemeToggle() {
  const [pref, setPref] = useState(getThemePref);
  function cycle() {
    const next = NEXT[pref];
    applyTheme(next);
    setPref(next);
  }
  return (
    <button className="theme-toggle" onClick={cycle} title={LABEL[pref]} aria-label={LABEL[pref]}>
      {ICON[pref]}
    </button>
  );
}
