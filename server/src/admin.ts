import { createHash, timingSafeEqual } from 'node:crypto';
import express, { type Request } from 'express';
import type { PlayerId, Presence } from '@veroplay/shared';
import { ipKey, limiter } from './auth';

/** Shortest ADMIN_TOKEN accepted: a shorter one leaves the API off. */
export const MIN_TOKEN_LENGTH = 24;

/** What the admin API reads from the running server. */
export interface OnlineSource {
  /** Players connected now, with their status. */
  players(): { id: PlayerId; status: Presence }[];
  /** Game and name in the player's online room, if any. */
  room(id: PlayerId): { gameId: string; name: string } | null;
  /** Usernames of the ids that are accounts. */
  usernames(ids: readonly PlayerId[]): Promise<Map<PlayerId, string>>;
}

export interface OnlineUser {
  id: PlayerId;
  /** Username for accounts, the name chosen in the room for guests, else null. */
  name: string | null;
  /** Null when the database didn't answer. */
  account: boolean | null;
  status: Exclude<Presence, 'offline'>;
  /** Game of the online room (null for games on the device, which the server doesn't know). */
  gameId: string | null;
}

/** Players in a group, split by accounts and guests (null when the database didn't answer). */
export interface Tally {
  total: number;
  accounts: number | null;
  guests: number | null;
}

export interface OnlineCounts {
  online: Tally;
  /** In a game: an online room in play (`playing`) or a game on the device (`playingLocal`). */
  inGame: Tally;
  playing: number;
  playingLocal: number;
}

type Online = { id: PlayerId; status: Exclude<Presence, 'offline'> };
const isInGame = (s: Presence) => s === 'playing' || s === 'playingLocal';

/** Players online with their usernames (null names when the database is down). */
async function lookUp(source: Pick<OnlineSource, 'players' | 'usernames'>) {
  const players = source.players().filter((p): p is Online => p.status !== 'offline');
  try {
    return { players, names: await source.usernames(players.map((p) => p.id)) };
  } catch (e) {
    // The counts matter most (e.g. to the deploy workflow): answer without the split.
    console.error('Looking up usernames failed', e);
    return { players, names: null };
  }
}

/** How many players are online and in a game: nothing that names them. */
export function onlineCounts(players: readonly Online[], names: Map<PlayerId, string> | null): OnlineCounts {
  const tally = (group: readonly Online[]): Tally => {
    const accounts = names ? group.filter((p) => names.has(p.id)).length : null;
    return { total: group.length, accounts, guests: accounts === null ? null : group.length - accounts };
  };
  return {
    online: tally(players),
    inGame: tally(players.filter((p) => isInGame(p.status))),
    playing: players.filter((p) => p.status === 'playing').length,
    playingLocal: players.filter((p) => p.status === 'playingLocal').length,
  };
}

/** How long the public counts are reused, so that requests can't load the database. */
const COUNTS_TTL_MS = 5_000;

/**
 * Public counts of the players online, with no names or ids: safe without
 * a token, e.g. for the deploy workflow.
 */
export function onlineRouter(source: Pick<OnlineSource, 'players' | 'usernames'>, ttlMs = COUNTS_TTL_MS) {
  const router = express.Router();
  let cached: { at: number; counts: Promise<OnlineCounts> } | null = null;
  router.get('/', async (_req, res) => {
    if (!cached || Date.now() - cached.at >= ttlMs) {
      cached = { at: Date.now(), counts: lookUp(source).then(({ players, names }) => onlineCounts(players, names)) };
    }
    res.set('Cache-Control', 'no-store').json({ ok: true, counts: await cached.counts });
  });
  return router;
}

const sha256 = (value: string) => createHash('sha256').update(value).digest();

/**
 * Read-only API for the maintainers, e.g. to hold a deploy while many
 * players are in a game. It answers only with `Authorization: Bearer
 * <ADMIN_TOKEN>`, and doesn't exist (404) while ADMIN_TOKEN is not set.
 */
export function adminRouter(token: string | undefined, source: OnlineSource) {
  const router = express.Router();
  const enabled = typeof token === 'string' && token.length >= MIN_TOKEN_LENGTH;
  if (token && !enabled) console.warn(`ADMIN_TOKEN is shorter than ${MIN_TOKEN_LENGTH} characters: the admin API is off`);
  const expected = enabled ? sha256(token) : null;
  // Wrong tokens: 20 per IP every 15 minutes.
  const failures = limiter(20, 15 * 60 * 1000);

  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (!expected) return res.status(404).json({ ok: false, error: 'Not found' });
    const ip = ipKey(req.ip ?? '');
    if (failures.blocked(ip)) return res.status(429).json({ ok: false, error: 'Too many attempts' });
    if (!authorized(req, expected)) {
      failures.hit(ip);
      return res.status(401).set('WWW-Authenticate', 'Bearer').json({ ok: false, error: 'Unauthorized' });
    }
    next();
  });

  /**
   * Players online now: `?inGame=true` only those in a game (online or on
   * the device), `?inGame=false` only those not in one. The counts are
   * always of everyone online.
   */
  router.get('/online', async (req, res) => {
    const filter = req.query.inGame;
    if (filter !== undefined && filter !== 'true' && filter !== 'false') {
      return res.status(400).json({ ok: false, error: 'inGame must be true or false' });
    }
    const { players, names } = await lookUp(source);
    const listed = filter === undefined ? players : players.filter((p) => isInGame(p.status) === (filter === 'true'));
    const users: OnlineUser[] = listed.map(({ id, status }) => {
      const room = source.room(id);
      const username = names?.get(id) ?? null;
      return { id, name: username ?? room?.name ?? null, account: names ? username !== null : null, status, gameId: room?.gameId ?? null };
    });
    res.json({
      ok: true,
      counts: onlineCounts(players, names),
      users,
    });
  });

  return router;
}

/** Compares the bearer token in constant time (hashes have the same length). */
function authorized(req: Request, expected: Buffer) {
  const given = req.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  return given !== undefined && timingSafeEqual(sha256(given), expected);
}
