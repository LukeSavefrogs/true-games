import { SOLO_BATCH, type SoloResult } from '@veroplay/shared';
import { connectOnce, socket } from './socket';
import { getName, getToken } from './storage';

/*
 * Finished single-player games, sent to the server for the missions. They
 * wait in the browser until the server has them, so a game played offline
 * counts once the connection is back (the server saves each id once).
 */

const PENDING_KEY = 'veroplay:solo-pending';
/** Games kept while offline: older ones are dropped. */
const MAX_PENDING = 100;
const TIMEOUT = 5000;
/** Wait before sending again after a failure. */
const RETRY_MS = 30_000;
/** Times the server can fail to save games (e.g. its database is down) before they're dropped. */
const MAX_TRIES = 3;

/** A game waiting to be sent: `token` is the player who played it, `tries` the failed sends. */
type Pending = SoloResult & { token: string; tries?: number };

function readPending(): Pending[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(PENDING_KEY) ?? '[]');
    return Array.isArray(list) ? (list as Pending[]) : [];
  } catch {
    return [];
  }
}

const writePending = (list: Pending[]) => localStorage.setItem(PENDING_KEY, JSON.stringify(list.slice(-MAX_PENDING)));

function randomId() {
  // crypto.randomUUID doesn't exist outside HTTPS (e.g. a phone on the LAN).
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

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
      const res = await socket
        .timeout(TIMEOUT)
        .emitWithAck('solo:finished', {
          results: batch.map(({ token: _, tries: __, ...result }) => result),
          name: getName(),
        })
        .catch(() => null);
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

/** Saves a finished single-player game and sends it to the server as soon as it can. */
export function reportSolo(result: Omit<SoloResult, 'id'>) {
  writePending([...readPending(), { ...result, id: randomId(), token: getToken() }]);
  // A send in progress picks it up in its next batch.
  if (socket.connected) void flush();
  else connectOnce();
}

socket.on('connect', () => void flush());
