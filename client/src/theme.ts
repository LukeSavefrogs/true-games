export type ThemePref = 'system' | 'light' | 'dark';

const KEY = 'veroplay:theme';
const BAR_COLOR = { light: '#f6f4ff', dark: '#14122b' };
const darkQuery = matchMedia('(prefers-color-scheme: dark)');

export function getThemePref(): ThemePref {
  const t = localStorage.getItem(KEY);
  return t === 'light' || t === 'dark' ? t : 'system';
}

export function applyTheme(pref: ThemePref) {
  const root = document.documentElement;
  if (pref === 'system') {
    localStorage.removeItem(KEY);
    delete root.dataset.theme;
  } else {
    localStorage.setItem(KEY, pref);
    root.dataset.theme = pref;
  }
  const resolved = pref === 'system' ? (darkQuery.matches ? 'dark' : 'light') : pref;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BAR_COLOR[resolved]);
}

// Se il tema segue il sistema, aggiorna la barra del browser quando cambia.
darkQuery.addEventListener('change', () => applyTheme(getThemePref()));
