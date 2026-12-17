import {
  createContext,
  useContext,
  useEffect,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react';
import useSessionStorageState from 'use-session-storage-state';

/*
 * Games played on the device (against the computer, or friends on the same
 * screen) keep their state in the tab's sessionStorage, so a reload brings the
 * game back where it was. Leaving the game page (or going back to a game's
 * setup) forgets it, as a game left that way was already lost.
 *
 * Keys are grouped by scope: the page of a game and mode, then e.g. the table
 * of the game inside it. A scope forgets its keys when it goes away for good
 * (a reload doesn't unmount anything, so it keeps them).
 */

const BASE = 'veroplay:play:';
/** Saves of another version of the app may not fit this code: they are dropped. */
const CURRENT = `${BASE}${__APP_VERSION__}:`;
/** Scopes that aren't meant to survive a reload (e.g. a game inside a marathon). */
const THROWAWAY = `${CURRENT}tmp:`;

function storageKeys(): string[] {
  try {
    return Array.from({ length: sessionStorage.length }, (_, i) => sessionStorage.key(i)!);
  } catch {
    return [];
  }
}

function forget(test: (key: string) => boolean) {
  for (const key of storageKeys()) {
    if (test(key)) {
      try {
        sessionStorage.removeItem(key);
      } catch {
        // Nothing to do: it'll be dropped with the tab.
      }
    }
  }
}

/** The prefix of the game page at `path` (`/game/<id>/<mode>`), if it's one. */
const pagePrefix = (path: string) => {
  const m = /^\/game\/([^/]+)\/([^/]+)/.exec(path);
  return m ? `${CURRENT}${m[1]}/${m[2]}/` : null;
};

// At start (a reload, or a link typed in the address bar), only the game of this page can come back.
{
  const keep = typeof location === 'undefined' ? null : pagePrefix(location.pathname);
  forget((key) => key.startsWith(BASE) && !(keep && key.startsWith(keep)));
}

/**
 * Can the tab keep values? When it can't (e.g. site data blocked), the
 * package would keep them in memory, under the same keys for every game:
 * a new game would get back the last one.
 */
const usable = (() => {
  try {
    sessionStorage.setItem(`${BASE}probe`, '1');
    sessionStorage.removeItem(`${BASE}probe`);
    return true;
  } catch {
    return false;
  }
})();

const holders = new Map<string, number>();

/**
 * Keeps the keys of a scope while it's on screen; once it's gone (and not
 * back at once, as React does in development), they're forgotten.
 */
function hold(prefix: string): () => void {
  holders.set(prefix, (holders.get(prefix) ?? 0) + 1);
  return () => {
    holders.set(prefix, holders.get(prefix)! - 1);
    setTimeout(() => {
      if (holders.get(prefix) !== 0) return;
      holders.delete(prefix);
      forget((key) => key.startsWith(prefix));
    });
  };
}

const Scope = createContext<string | null>(null);

let throwaways = 0;

/**
 * A group of saved values. The outermost one, with `page`, is the game page
 * (one per game and mode); without it, saves last only while on screen.
 */
export function SaveScope({ name, page = false, children }: { name: string; page?: boolean; children: ReactNode }) {
  const parent = useContext(Scope);
  const [prefix] = useState(() => `${page ? CURRENT : (parent ?? `${THROWAWAY}${++throwaways}:`)}${name}/`);
  useEffect(() => hold(prefix), [prefix]);
  return <Scope value={prefix}>{children}</Scope>;
}

/**
 * Like `useState`, but the value comes back after a reload of the page.
 * `name` must be unique in its scope; the value must be plain JSON.
 */
export function useSaved<T>(name: string, initial: T | (() => T)): [T, Dispatch<SetStateAction<T>>] {
  // The same choice for the whole life of the page, so the hooks called stay the same.
  // biome-ignore-start lint/correctness/useHookAtTopLevel: `usable` never changes while the page lives
  if (!usable) return useState(initial);
  const scope = useContext(Scope);
  const [own] = useState(() => (scope ? null : `${THROWAWAY}${++throwaways}:`));
  useEffect(() => (own ? hold(own) : undefined), [own]);
  const [value, setValue] = useSessionStorageState<T>(`${scope ?? own}${name}`, {
    defaultValue: initial,
    storageSync: false,
  });
  // biome-ignore-end lint/correctness/useHookAtTopLevel: see above
  return [value, setValue];
}

/**
 * Runs `count` once when a game ends (e.g. adding it to the score), and not
 * again when the finished game comes back after a reload. One per scope.
 */
export function useCountOnce(over: boolean, count: () => void) {
  const [counted, setCounted] = useSaved('counted', false);
  useEffect(() => {
    if (over && !counted) {
      count();
      setCounted(true);
    } else if (!over && counted) setCounted(false);
  }, [over]);
}
