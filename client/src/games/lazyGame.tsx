import { t } from '@lingui/core/macro';
import { lazy, Suspense, type ComponentType, type ReactNode } from 'react';
import { ErrorBoundary, type FallbackProps } from 'react-error-boundary';
import { Button } from '../components/ui/Button';

/** A game screen loaded on first use, with `preload()` to fetch it earlier. */
export type LazyGameComponent<P extends object> = ((props: P) => ReactNode) & { preload: () => Promise<unknown> };

/**
 * Wraps a game screen so its code (and that of its board, cards, CSS…) is
 * downloaded only when it is first shown, or on `preload()`. Shows a spinner
 * meanwhile, and a reload button if the download fails: callers need no
 * `<Suspense>` or error boundary of their own.
 */
export function lazyGame<P extends object>(load: () => Promise<ComponentType<P>>): LazyGameComponent<P> {
  let loading: Promise<{ default: ComponentType<P> }> | undefined;
  const preload = () =>
    (loading ??= load().then(
      (component) => ({ default: component }),
      (cause: unknown) => {
        throw new GameLoadError(cause);
      },
    ));
  const Lazy = lazy(preload) as unknown as ComponentType<P>;
  // biome-ignore lint/correctness/noComponentHookFactories: built once per game at module level, never during a render
  const Screen = (props: P) => (
    <ErrorBoundary FallbackComponent={LoadFailed}>
      <Suspense fallback={<GameLoading />}>
        <Lazy {...props} />
      </Suspense>
    </ErrorBoundary>
  );
  return Object.assign(Screen, { preload });
}

/** Starts downloading a game's screens, e.g. as soon as its page opens. */
export function preloadGame(game: { Local?: unknown; Rules: unknown; Online?: unknown }) {
  for (const screen of [game.Local, game.Rules, game.Online]) {
    void (screen as Partial<LazyGameComponent<object>> | undefined)?.preload?.().catch(() => {});
  }
}

function GameLoading() {
  return (
    <div className="game-loading" role="status" aria-busy="true" aria-label={t`Caricamento…`}>
      <div className="loading-spinner" aria-hidden="true" />
    </div>
  );
}

/** A game screen's code couldn't be downloaded (offline, or a newer version deployed). */
class GameLoadError extends Error {
  constructor(cause: unknown) {
    super('Game screen download failed', { cause });
  }
}

// Browsers remember a failed import() of a file: only reloading the page
// fetches it again (games on the device and online rooms survive a reload).
function LoadFailed({ error }: FallbackProps) {
  if (!(error instanceof GameLoadError)) throw error; // a bug in the game: the page's error screen
  return (
    <div className="game-loading" role="alert">
      <p className="notice">{t`Non è stato possibile caricare il gioco. Controlla la connessione.`}</p>
      {/* Its saved copy may be broken (see index.html): repaired before reloading. */}
      <Button
        className="btn primary"
        onClick={() => window.__veroplayRepairing || window.__veroplayRepair?.() || location.reload()}
      >
        {t`Riprova`}
      </Button>
    </div>
  );
}

// After a new version is deployed, the files of the old one are gone: a page
// still running the old version reloads once to get the new files.
const RELOADED_AT = 'veroplay:chunk-reload';
globalThis.addEventListener?.('vite:preloadError', () => {
  // Before the app starts, index.html repairs it (see main.tsx).
  if (!navigator.onLine || !window.__veroplayStarted) return;
  try {
    const last = Number(sessionStorage.getItem(RELOADED_AT) ?? 0);
    if (Date.now() - last < 60_000) return; // just reloaded: show the retry button instead
    sessionStorage.setItem(RELOADED_AT, String(Date.now()));
  } catch {
    return; // storage blocked: no loop guard, so no reload
  }
  location.reload();
});
