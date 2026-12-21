import { I18nProvider } from '@lingui/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { App } from './App';
import { startAudio } from './audio';
// Self-hosted fonts (work offline): Montserrat for the TRUESAVE wordmark, as in the logo,
// Shantell Sans for titles, inked like the illustrations.
import '@fontsource/montserrat/latin-800.css';
import '@fontsource/shantell-sans/latin-700.css';
import './styles.css';
import './install';
import { i18n, initI18n } from './i18n';
import { loadAccount } from './net/account';
import { loadCatalogPrefs } from './net/catalog';
import { preventTapToSearch } from './tapToSearch';
import { applyTheme, getThemePref } from './theme';
import { applyCardTiming } from './components/cards/timing';

/** Waits forever if a repair reloads the page (see index.html). */
const awaitRepair = async () => {
  if (await window.__veroplayRepairing) await new Promise(() => {});
};

applyTheme(getThemePref());
applyCardTiming();
startAudio();
preventTapToSearch();
try {
  await initI18n();
} catch (e) {
  // The language's file didn't load (see index.html): repairing reloads the page.
  await awaitRepair();
  window.__veroplayRepair?.();
  await awaitRepair();
  throw e;
}
// After the language, so errors (e.g. server unreachable) can be translated.
void loadAccount();
// The loading screen waits for the favorites too (they also settle the player's identity).
void loadCatalogPrefs();

window.__veroplayCheckStyles?.();
// A repair under way: wait for its reload, as the app would start again in this tab without its guard.
await awaitRepair();
// The app starts: its own files loaded, later failures are handled where they happen.
window.__veroplayStarted = true;
try {
  sessionStorage.removeItem('veroplay:repair');
} catch {}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider i18n={i18n}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </I18nProvider>
  </StrictMode>,
);
