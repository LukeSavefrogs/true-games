import { SOLO_BATCH, type Ack } from '@veroplay/shared';
import { connectOnce, socket } from './socket';
import { getToken } from './storage';

/*
 * Games finished on the device, sent to the server. They wait in the browser
 * until the server has them, so a game played offline counts once the
 * connection is back (the server saves each id once).
 */

/** Games kept while offline: older ones are dropped. */
const MAX_PENDING = 100;
export const SEND_TIMEOUT = 5000;
/** Wait before sending again after a failure. */
const RETRY_MS = 30_000;
/** Times the server can fail to save games (e.g. its database is down) before they're dropped. */
const MAX_TRIES = 3;

function randomId() {
  // crypto.randomUUID doesn't exist outside HTTPS (e.g. a phone on the LAN).
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * A list of games waiting to be sent, kept in localStorage under `key`.
 * `send` gives a batch to the server. Returns the function that adds a game
 * and sends it as soon as it can.
 */
export function createOutbox<T extends { id: string }>(
  key: string,
  send: (games: T[]) => Promise<Ack<{ saved: string[]; refused: string[] }>>,
): (game: Omit<T, 'id'>) => void {
  /** A game waiting to be sent: `token` is the player who played it, `tries` the failed sends. */
  type Pending = T & { token: string; tries?: number };

  function readPending(): Pending[] {
    try {
      const list: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
      return Array.isArray(list) ? (list as Pending[]) : [];
    } catch {
      return [];
    }
  }

  const writePending = (list: Pending[]) => localStorage.setItem(key, JSON.stringify(list.slice(-MAX_PENDING)));

  let sending = false;
  let retry: ReturnType<typeof setTimeout> | undefined;

  function retryLater() {
    clearTimeout(retry);
    retry = setTimeout(() => void flush(), RETRY_MS);
  }

  /**
   * Sends the waiting games of the current player, a batch at a time. Games
   * of another player (before a login or logout) are dropped: they can't be
   * sent as theirs any more.
   */
  async function flush() {
    if (sending || !socket.connected) return;
    sending = true;
    try {
      for (;;) {
        const token = getToken();
        const mine = readPending().filter((g) => g.token === token);
        writePending(mine);
        const batch = mine.slice(0, SOLO_BATCH);
        if (batch.length === 0) return;
        const res = await send(batch.map(({ token: _, tries: __, ...game }) => game as unknown as T)).catch(() => null);
        if (!res) return retryLater();
        const ids = new Set(batch.map((g) => g.id));
        if (res.ok) {
          const done = new Set([...res.saved, ...res.refused]);
          writePending(readPending().filter((g) => !done.has(g.id)));
          // Games the server didn't mention would come back forever.
          if (batch.every((g) => !done.has(g.id))) return;
        } else {
          writePending(
            readPending().flatMap((g) => {
              if (!ids.has(g.id)) return [g];
              const tries = (g.tries ?? 0) + 1;
              return tries >= MAX_TRIES ? [] : [{ ...g, tries }];
            }),
          );
          return retryLater();
        }
      }
    } finally {
      sending = false;
    }
  }

  socket.on('connect', () => void flush());

  return (game) => {
    writePending([...readPending(), { ...game, id: randomId(), token: getToken() } as Pending]);
    // A send in progress picks it up in its next batch.
    if (socket.connected) void flush();
    else connectOnce();
  };
}
