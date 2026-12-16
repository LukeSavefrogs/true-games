import { t } from '@lingui/core/macro';
import { lazy, Suspense, type ComponentType, type ReactNode } from 'react';

/** A game screen loaded on first use, with `preload()` to fetch it earlier. */
export type LazyGameComponent<P extends object> = ((props: P) => ReactNode) & { preload: () => Promise<unknown> };

/**
 * Wraps a game screen so its code (and that of its board, cards, CSS…) is
 * downloaded only when it is first shown, or on `preload()`. Shows a spinner
 * meanwhile: callers need no `<Suspense>` of their own.
 */
export function lazyGame<P extends object>(load: () => Promise<ComponentType<P>>): LazyGameComponent<P> {
  let loading: Promise<{ default: ComponentType<P> }> | undefined;
  const preload = () =>
    (loading ??= load().then(
      (component) => ({ default: component }),
      (error: unknown) => {
        loading = undefined; // e.g. offline: try again next time
        throw error;
      },
    ));
  const Lazy = lazy(preload) as unknown as ComponentType<P>;
  const Screen = (props: P) => (
    <Suspense fallback={<GameLoading />}>
      <Lazy {...props} />
    </Suspense>
  );
  return Object.assign(Screen, { preload });
}

/** Starts downloading a game's screens, e.g. as soon as its page opens. */
export function preloadGame(game: { Local: unknown; Rules: unknown; Online?: unknown }) {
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
