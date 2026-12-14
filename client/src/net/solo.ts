import type { SoloResult } from '@veroplay/shared';
import { socket } from './socket';
import { getName } from './storage';

/*
 * Finished single-player games, sent to the server for the missions. They
 * wait in the browser until the server has them, so a game played offline
 * counts once the connection is back (the server saves each id once).
 */

const PENDING_KEY = 'veroplay:solo-pending';
/** Games kept while offline: older ones are dropped. */
const MAX_PENDING = 100;
const TIMEOUT = 5000;

/** A game waiting to be sent, with the times the server refused it. */
type Pending = SoloResult & { tries?: number };

/** Times the server can refuse a game (e.g. its database is down) before it's dropped. */
const MAX_TRIES = 3;

function readPending(): Pending[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(PENDING_KEY) ?? '[]');
    return Array.isArray(list) ? (list as Pending[]) : [];
  } catch {
    return [];
  }
}

const writePending = (list: Pending[]) => localStorage.setItem(PENDING_KEY, JSON.stringify(list.slice(-MAX_PENDING)));

/** Updates a waiting game (null removes it), keeping the ones added meanwhile. */
const update = (id: string, next: Pending | null) =>
  writePending(readPending().flatMap((r) => (r.id !== id ? [r] : next ? [next] : [])));

function randomId() {
  // crypto.randomUUID doesn't exist outside HTTPS (e.g. a phone on the LAN).
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

let sending = false;

/** Sends the waiting games, one at a time; stops if the server can't be reached. */
async function flush() {
  if (sending) return;
  sending = true;
  try {
    for (const game of readPending()) {
      const { tries, ...result } = game;
      let res;
      try {
        res = await socket.timeout(TIMEOUT).emitWithAck('solo:finished', { result, name: getName() });
      } catch {
        return;
      }
      if (res.ok || (tries ?? 0) + 1 >= MAX_TRIES) update(game.id, null);
      else update(game.id, { ...game, tries: (tries ?? 0) + 1 });
    }
  } finally {
    sending = false;
  }
}

/** Saves a finished single-player game and sends it to the server as soon as it can. */
export function reportSolo(result: Omit<SoloResult, 'id'>) {
  writePending([...readPending(), { ...result, id: randomId() }]);
  if (socket.connected) void flush();
  else socket.connect();
}

socket.on('connect', () => void flush());
