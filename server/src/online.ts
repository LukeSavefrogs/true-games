import express from 'express';
import type { PlayerId, Presence } from '@veroplay/shared';

/** What the counts read from the running server. */
export interface OnlineSource {
  /** Players connected now, with their status. */
  players(): { id: PlayerId; status: Presence }[];
  /** Usernames of the ids that are accounts. */
  usernames(ids: readonly PlayerId[]): Promise<Map<PlayerId, string>>;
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

/** How many players are online and in a game: nothing that names them. */
export async function onlineCounts(source: OnlineSource): Promise<OnlineCounts> {
  const players = source.players().filter((p): p is Online => p.status !== 'offline');
  let names: Map<PlayerId, string> | null = null;
  try {
    names = await source.usernames(players.map((p) => p.id));
  } catch (e) {
    // The totals matter most (e.g. to the deploy workflow): answer without the split.
    console.error('Looking up usernames failed', e);
  }
  const tally = (group: readonly Online[]): Tally => {
    const accounts = names ? group.filter((p) => names.has(p.id)).length : null;
    return { total: group.length, accounts, guests: accounts === null ? null : group.length - accounts };
  };
  return {
    online: tally(players),
    inGame: tally(players.filter((p) => p.status === 'playing' || p.status === 'playingLocal')),
    playing: players.filter((p) => p.status === 'playing').length,
    playingLocal: players.filter((p) => p.status === 'playingLocal').length,
  };
}

/** How long the counts are reused, so that requests can't load the database. */
const COUNTS_TTL_MS = 5_000;

/**
 * Public counts of the players online, with no names or ids: safe without
 * a token, e.g. for the deploy workflow.
 */
export function onlineRouter(source: OnlineSource, ttlMs = COUNTS_TTL_MS) {
  const router = express.Router();
  let cached: { at: number; counts: Promise<OnlineCounts> } | null = null;
  router.get('/', async (_req, res) => {
    if (!cached || Date.now() - cached.at >= ttlMs) cached = { at: Date.now(), counts: onlineCounts(source) };
    res.set('Cache-Control', 'no-store').json({ ok: true, counts: await cached.counts });
  });
  return router;
}
