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

/** How many players are online and in a game: nothing that names them. */
export function onlineCounts(players: readonly { status: Presence }[]) {
  const online = players.filter((p) => p.status !== 'offline');
  const playing = online.filter((p) => p.status === 'playing').length;
  const playingLocal = online.filter((p) => p.status === 'playingLocal').length;
  return { online: online.length, inGame: playing + playingLocal, playing, playingLocal };
}

/**
 * Public counts of the players online, with no names or ids: safe without
 * a token, e.g. for the deploy workflow.
 */
export function onlineRouter(players: OnlineSource['players']) {
  const router = express.Router();
  router.get('/', (_req, res) => {
    res.set('Cache-Control', 'no-store').json({ ok: true, counts: onlineCounts(players()) });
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
    const all = source.players().filter((p): p is { id: PlayerId; status: OnlineUser['status'] } => p.status !== 'offline');
    const inGame = (s: Presence) => s === 'playing' || s === 'playingLocal';
    const listed = filter === undefined ? all : all.filter((p) => inGame(p.status) === (filter === 'true'));

    let names: Map<PlayerId, string> | null = null;
    try {
      names = await source.usernames(listed.map((p) => p.id));
    } catch (e) {
      // The counts matter most (e.g. to a deploy gate): answer without names.
      console.error('Looking up usernames failed', e);
    }
    const users: OnlineUser[] = listed.map(({ id, status }) => {
      const room = source.room(id);
      const username = names?.get(id) ?? null;
      return { id, name: username ?? room?.name ?? null, account: names ? username !== null : null, status, gameId: room?.gameId ?? null };
    });
    res.json({
      ok: true,
      counts: onlineCounts(all),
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
