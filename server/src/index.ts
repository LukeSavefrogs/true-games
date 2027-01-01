import { existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Server } from 'socket.io';
import {
  checkSoloResult,
  msg,
  REINVITE_MS,
  SOLO_RULES,
  type LocalGame,
  type SoloResult,
  savedOptions,
  type Ack,
  type ClientToServer,
  type FriendsView,
  type PlayerLook,
  type PushKind,
  type ServerToClient,
} from '@veroplay/shared';
import { onlineRouter } from './online';
import {
  endpointPayload,
  favoritePayload,
  invitePayload,
  leaderboardPayload,
  hiddenAuth,
  hiddenPayload,
  lenient,
  payload,
  presencePayload,
  unavailablePayload,
  profilePayload,
  pushKindPayload,
  recordsPayload,
  respondPayload,
  searchPayload,
  localGame,
  localPayload,
  soloPayload,
  subscribePayload,
  userPayload,
} from './schemas';
import {
  authRouter,
  guestId,
  isValidToken,
  limiter,
  onGuestReplaced,
  onSessionsRevoked,
  resolvePlayer,
  sha256,
} from './auth';
import { awayAfterMs, ENVIRONMENT, offlineAfterMs, unavailableHoldMs } from './env';
import {
  accountById,
  addPushSubscription,
  areFriends,
  catalogPrefs,
  friendIds,
  friendLinks,
  hasPushSubscription,
  initDb,
  isUsername,
  notifiable,
  onRewardsEquipped,
  leaderboard,
  recordLocal,
  soloRecords,
  playerStats,
  publicProfile,
  pushKindsOff,
  pushTargets,
  recordBonus,
  recordGame,
  recordSolo,
  removeFriend,
  removePushSubscription,
  setPushKind,
  requestFriend,
  saveRooms,
  respondFriend,
  searchUsers,
  sessionUser,
  setFavorite,
  syncMissions,
  takeRooms,
  upsertPlayer,
  usernames,
} from './db';
import { cleanName, Lobby, type RoomSnapshot } from './lobby';
import { Presence } from './presence';
import { announceNewGames, notify, pushPublicKey } from './push';
import { DB_RETRIES, delaysFromEnv, withRetry } from './retry';
import { siteRouter } from './site';

const PORT = Number(process.env.PORT ?? 3001);

const app = express();
const httpServer = createServer(app);
const io = new Server<ClientToServer, ServerToClient, object, { playerId: string; fallback?: boolean }>(httpServer);

// Number of reverse proxies in front of the server (3 on Render, 1 behind the
// tunnel), so req.ip is the client's address for rate limiting. Off by default:
// without a proxy, X-Forwarded-For would let clients pick their own IP.
const trustProxy = Number(process.env.TRUST_PROXY ?? 0);
if (!Number.isInteger(trustProxy) || trustProxy < 0) throw new Error('TRUST_PROXY must be a whole number');
app.set('trust proxy', trustProxy);

app.get('/health', (_req, res) => {
  res.send('ok');
});

// TEMPORARY, only on previews: tells callers their own address, to check TRUST_PROXY.
if (process.env.IS_PULL_REQUEST === 'true') {
  app.get('/api/debug-ip', (req, res) => {
    res.json({ ip: req.ip, forwarded: req.get('x-forwarded-for'), socket: req.socket.remoteAddress });
  });
}

app.use('/api/auth', authRouter);
// How many players are online and in a game, with no names (see docs/developer/en/deploy.md).
app.use('/api/online', onlineRouter({ players: () => presence.list(), usernames }));

// In production the server also serves the built PWA.
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
if (existsSync(dist)) app.use(siteRouter(dist));

/** Socket.IO room with all the sockets of a player (their tabs and devices). */
const personal = (id: string) => `player:${id}`;

// A password reset logs out every other device: they continue as guests. The
// server also drops their connections, in case a client ignores the event.
onSessionsRevoked((id) => {
  io.to(personal(id)).emit('session:revoked');
  io.in(personal(id)).disconnectSockets(true);
});

// Also for the guest's other tabs, and if this one is offline: the others don't wait for who can't come back.
onGuestReplaced((id) => lobby.giveUp(id));

// Friends see each other's status in real time (and only friends).
const presence = new Presence(
  (id) => {
    const room = lobby.roomOf(id);
    return room?.status === 'playing' ? room.gameId : null;
  },
  (id, status, gameId) => {
    friendIds(id)
      .then((ids) => {
        for (const f of ids) io.to(personal(f)).emit('friends:presence', { id, status, gameId });
      })
      .catch((e) => console.error('Sending presence failed', e));
  },
  unavailableHoldMs(),
  awayAfterMs(),
  offlineAfterMs(),
);

/** Players told that they have a game to go back to. */
const toldAway = new Map<string, string>();
const refreshAway = (id: string) => {
  const game = lobby.awayGame(id);
  // From a match to the bracket and back, the code changes.
  if (game?.code === toldAway.get(id)) return;
  if (game) toldAway.set(id, game.code);
  else toldAway.delete(id);
  io.to(personal(id)).emit('game:away', game);
};

/** Tells every tab of the player which room they are in. */
const tellSeat = (id: string) =>
  void io.to(personal(id)).emit('room:seat', { id, code: lobby.roomOf(id)?.code ?? null });

const lobby = new Lobby({
  // Everyone gets their own view: players don't see others' secrets.
  changed: (room) => {
    for (const p of room.players) {
      if (p.socketId) io.to(p.socketId).emit('room:update', room.view(p.id));
      presence.refresh(p.id);
      refreshAway(p.id);
    }
    // Between two matches they have no seat here, but a bracket to go back to.
    for (const p of room.tournament?.entrants ?? []) refreshAway(p.id);
    const publicView = room.view(null);
    for (const s of room.spectators) io.to(s).emit('room:update', publicView);
  },
  streamed: (room, change) => {
    const sockets = [...room.players.flatMap((p) => p.socketId ?? []), ...room.spectators];
    if (sockets.length > 0) io.to(sockets).emit('game:stream', { code: room.code, change });
  },
  left: (id) => {
    tellSeat(id);
    presence.refresh(id);
    refreshAway(id);
  },
  closed: (room) => {
    io.to(room.code).emit('room:closed', room.code);
    io.in(room.code).socketsLeave(room.code);
  },
  reacted: (room, playerId, reaction) => {
    for (const p of room.players) {
      if (p.socketId) io.to(p.socketId).emit('room:reaction', { code: room.code, playerId, reaction });
    }
    for (const s of room.spectators) io.to(s).emit('room:reaction', { code: room.code, playerId, reaction });
  },
  finished: (room, awards, seconds) => {
    recordGame(
      room.gameId,
      awards.map((a) => ({
        ...a,
        name: [...room.players, ...room.gone].find((p) => p.id === a.playerId)?.name ?? 'Player',
      })),
      seconds,
      savedOptions(room.game.options, room.options),
    )
      .then((playedAt) => {
        // Missions of the day the game was played, even if it ended just past midnight.
        for (const { playerId } of awards) {
          syncMissions(playerId, playedAt.slice(0, 10))
            .then(({ completed }) => io.to(personal(playerId)).emit('missions:changed', { completed }))
            .catch((e) => console.error('Updating missions failed', e));
        }
      })
      .catch((e) => console.error('Saving results failed', e));
  },
  marathonWon: (room, winner, bonus) => {
    recordBonus(winner, room.player(winner)?.name ?? 'Player', `marathon:${randomUUID()}`, bonus).catch((e) =>
      console.error('Saving marathon bonus failed', e),
    );
  },
  tournamentWon: (_room, winner, name, bonus) => {
    recordBonus(winner, name, `tournament:${randomUUID()}`, bonus).catch((e) =>
      console.error('Saving tournament bonus failed', e),
    );
  },
  matchReady: (id, room, tournament) => {
    io.to(personal(id)).emit('tournament:match', { code: room.code, tournament: tournament.code });
  },
});

// Levelled up: the player's tabs and who is in a room with them see the new frame.
onRewardsEquipped((id, rewards) => {
  lobby.setLook(id, rewards);
  io.to(personal(id)).emit('rewards:equipped', rewards);
});

// --- Restarts (deploys) ---
// A server shutting down saves its rooms (see shutdown below); the next one
// restores them, at start and, since during a deploy it starts before the old
// one stops, whenever a player connects in its first minutes.

const STARTED_AT = Date.now();
/** How long after starting the server looks for rooms saved by the old one. */
const RESTORE_WINDOW_MS = 10 * 60_000;
/** Fewest milliseconds between two looks. */
const RESTORE_EVERY_MS = 2_000;
let restoring: Promise<void> | null = null;
let restoreCheckedAt = 0;
let stopping = false;

function restoreSaved(): Promise<void> {
  const now = Date.now();
  // Shutting down: the rooms just saved are for the next server.
  if (stopping) return Promise.resolve();
  if (restoring) return restoring;
  if (now - STARTED_AT > RESTORE_WINDOW_MS || now - restoreCheckedAt < RESTORE_EVERY_MS) return Promise.resolve();
  restoreCheckedAt = now;
  const entrants: string[] = [];
  restoring = takeRooms((room) => {
    const restored = lobby.restore(room as RoomSnapshot);
    if (restored) entrants.push(...((room as RoomSnapshot).tournament?.entrants ?? []).map((p) => p.id));
    return restored;
  })
    .then(({ restored, saved }) => {
      // Who came back before their tournament did.
      for (const id of entrants) if (lobby.awayGame(id)) refreshAway(id);
      if (saved > 0) console.log(`Restored ${restored} of ${saved} saved rooms`);
    })
    .catch((e) => console.error('Restoring rooms failed', e))
    .finally(() => {
      restoring = null;
    });
  return restoring;
}

/**
 * On SIGTERM (Render sends it to the old server after a deploy) the rooms
 * are frozen and saved, and players are told: their clients reconnect to
 * the new server, which restores the rooms.
 */
async function shutdown(signal: string) {
  if (stopping) return;
  stopping = true;
  const rooms = lobby.freeze();
  console.log(`${signal}: saving ${rooms.length} rooms`);
  io.emit('server:restarting');
  try {
    await saveRooms(rooms);
  } catch (e) {
    console.error('Saving rooms failed', e);
  }
  // Closing the sockets makes the clients reconnect at once (to the new server).
  await Promise.race([io.close(), new Promise((resolve) => setTimeout(resolve, 2_000))]);
  process.exit(0);
}
process.once('SIGTERM', () => void shutdown('SIGTERM'));
process.once('SIGINT', () => void shutdown('SIGINT'));

// After a fallback to guest, when to look up the player again (ms).
const RECHECK_DELAYS = delaysFromEnv('DB_RECHECK_DELAYS', [5_000, 15_000, 30_000, 60_000, 120_000]);

/**
 * The client sends a secret token (stored in the browser). The player id is
 * its account if logged in, otherwise derived from the token's hash (guest),
 * so whoever sees the id can't impersonate them.
 */
io.use(async (socket, next) => {
  const token: unknown = socket.handshake.auth?.token;
  if (!isValidToken(token)) return next(new Error('Missing token'));
  try {
    // A database waking up may fail the first queries (e.g. opening the app
    // after a while): falling back to a guest at once would hide the account.
    socket.data.playerId = await withRetry(() => resolvePlayer(token), DB_RETRIES);
    // Rooms saved by the old server may have just arrived: seat the player back.
    await restoreSaved();
    next();
  } catch (e) {
    // Database down: keep the game playable, as a guest, and check again later.
    console.error('Resolving player failed', e);
    socket.data.playerId = guestId(token);
    socket.data.fallback = true;
    next();
  }
});

const reply = <T extends object>(ack: unknown, r: Ack<T>) => {
  if (typeof ack === 'function') ack(r);
};

// Single-player games: 20 sends (each up to SOLO_BATCH games) per player every 10 minutes.
const soloSends = limiter(20, 10 * 60 * 1000);
// Games finished on the device, some very short: 60 sends (each up to SOLO_BATCH games) per player every 10 minutes.
const localSends = limiter(60, 10 * 60 * 1000);
// Games on the device: each start tells the friends, so 60 starts per player every 10 minutes.
const localStarts = limiter(60, 10 * 60 * 1000);
// Turning "Unavailable" on tells the friends too: 60 times per player every 10 minutes.
const unavailableStarts = limiter(60, 10 * 60 * 1000);
// Friend notifications: one per kind, player and recipient every 6 hours.
const friendPushes = limiter(1, 6 * 60 * 60 * 1000);
// Game invites: the same friend to the same room once every REINVITE_MS, so a re-invite can't flood their phone.
const reinvites = limiter(1, REINVITE_MS);
// Turning notifications on: 20 per player every 10 minutes.
const pushSubscribes = limiter(20, 10 * 60 * 1000);

io.on('connection', (socket) => {
  const playerId = socket.data.playerId;
  const rawTab: unknown = socket.handshake.auth?.tab;
  /** The browser tab (null for clients older than this field). */
  const tab = typeof rawTab === 'string' && rawTab.length <= 64 ? rawTab : null;

  /** Leaves the game rooms (not the player's own). */
  const exit = () => {
    for (const r of socket.rooms) if (r !== socket.id && r !== personal(playerId)) socket.leave(r);
  };
  const enter = (code: string) => {
    exit();
    socket.join(code);
  };

  /**
   * Name and look shown in rooms and in the leaderboard: always the
   * username for accounts; guests can't take an account's username.
   */
  const playerName = async (raw: unknown): Promise<Ack<{ name: string; look: PlayerLook | null }>> => {
    try {
      const account = await accountById(playerId);
      if (account) {
        const { avatar, frame } = account;
        return { ok: true, name: account.username, look: { avatar, frame } };
      }
      const name = cleanName(raw);
      if (await isUsername(name)) {
        return {
          ok: false,
          error: msg('"{name}" is the name of an account: log in or choose another name'),
          params: { name },
        };
      }
      return { ok: true, name, look: null };
    } catch (e) {
      // Database down: allow the name rather than blocking the game.
      console.error('Checking player name failed', e);
      return { ok: true, name: cleanName(raw), look: null };
    }
  };

  /**
   * Connected as a guest because the database was down: once it answers
   * again, if the token belongs to an account, tells the client to
   * reconnect with it (unless it's in a game, which would lose its seat).
   */
  const recheck = (attempt: number) => {
    const delay = RECHECK_DELAYS[attempt];
    // Out of checks: stay a guest, and let the client stop waiting.
    if (delay === undefined) return void socket.emit('session:confirmed');
    setTimeout(async () => {
      if (!socket.connected) return;
      let id: string;
      try {
        id = await resolvePlayer(String(socket.handshake.auth.token));
      } catch {
        return recheck(attempt + 1);
      }
      if (!socket.connected) return;
      // A real guest: nothing to switch to.
      if (id === playerId) return void socket.emit('session:confirmed');
      const inGame = [...socket.rooms].some((r) => r !== socket.id && r !== personal(playerId));
      if (inGame) return recheck(attempt + 1);
      socket.emit('session:stale');
    }, delay);
  };
  if (socket.data.fallback) {
    // The client keeps its loading screen until the identity is settled.
    socket.emit('session:fallback');
    recheck(0);
  }

  socket.join(personal(playerId));
  const wasUnavailable = socket.handshake.auth?.unavailable === true;
  const { hiddenMs } = lenient(hiddenAuth, socket.handshake.auth);
  presence.connect(playerId, socket.id, wasUnavailable, tab ?? undefined, hiddenMs);
  // The player's other tabs and devices decide: tell this one if it remembers otherwise.
  const unavailable = presence.isUnavailable(playerId);
  if (unavailable !== wasUnavailable) socket.emit('presence:unavailable', { unavailable });
  const rejoined = lobby.connect(playerId, socket.id, tab);
  if (rejoined) enter(rejoined.code);
  // A tab may remember a room it was removed from meanwhile.
  tellSeat(playerId);
  // Their tabs already open know: tell this one too.
  const awayGame = lobby.awayGame(playerId);
  if (awayGame) toldAway.set(playerId, awayGame.code);
  // Also if there is none: a tab may remember a tournament they are out of by now.
  socket.emit('game:away', awayGame);

  socket.on('room:create', async (p, ack) => {
    const named = await playerName(p?.name);
    // Disconnected while waiting for the database: don't seat a dead socket.
    if (!socket.connected) return;
    if (!named.ok) return reply(ack, named);
    const res = lobby.create(playerId, socket.id, named.name, named.look, p?.gameId, p?.marathon, tab, p?.tournament);
    if (!res.ok) return reply(ack, res);
    lobby.unwatch(socket.id);
    void upsertPlayer(playerId, named.name).catch((e) => console.error('Saving player failed', e));
    enter(res.value.code);
    tellSeat(playerId);
    socket.emit('room:update', res.value.view(playerId));
    reply(ack, { ok: true, code: res.value.code });
  });

  socket.on('room:join', async (p, ack) => {
    if (!lobby.has(p?.code)) await restoreSaved();
    const named = await playerName(p?.name);
    if (!socket.connected) return;
    if (!named.ok) return reply(ack, named);
    // Joining a started tournament makes this socket a spectator of it: stop watching the last room first.
    lobby.unwatch(socket.id);
    const res = lobby.join(playerId, socket.id, named.name, named.look, p?.code, tab);
    if (!res.ok) return reply(ack, res);
    void upsertPlayer(playerId, named.name).catch((e) => console.error('Saving player failed', e));
    enter(res.value.code);
    tellSeat(playerId);
    socket.emit('room:update', res.value.view(playerId));
    reply(ack, { ok: true, code: res.value.code, you: playerId });
  });

  socket.on('room:watch', async (p, ack) => {
    if (!lobby.has(p?.code)) await restoreSaved();
    if (!socket.connected) return;
    const res = lobby.watch(socket.id, p?.code);
    if (!res.ok) return reply(ack, res);
    enter(res.value.code);
    socket.emit('room:update', res.value.view(null));
    reply(ack, { ok: true, code: res.value.code });
  });

  socket.on('room:leave', (p) => {
    exit();
    lobby.unwatch(socket.id);
    lobby.leave(playerId, tab, p?.code);
    presence.refresh(playerId);
  });

  socket.on('tournament:leave', (p, ack) => {
    const error = lobby.withdraw(playerId, p?.code);
    reply<object>(ack, error ? { ok: false, error } : { ok: true });
  });

  socket.on('room:stake', (ack) => reply(ack, { ok: true, atStake: lobby.atStake(playerId) }));

  socket.on('room:options', (p, ack) => {
    const error = lobby.setOptions(playerId, p?.options);
    reply<object>(ack, error ? { ok: false, error } : { ok: true });
  });

  socket.on('room:host', (p, ack) => {
    const error = lobby.setHost(playerId, p?.playerId);
    reply<object>(ack, error ? { ok: false, error } : { ok: true });
  });

  socket.on('game:start', (ack) => {
    const error = lobby.start(playerId);
    reply<object>(ack, error ? { ok: false, error } : { ok: true });
  });

  socket.on('game:rematch', (p, ack) => {
    const error = lobby.rematch(playerId, p?.want);
    reply<object>(ack, error ? { ok: false, error } : { ok: true });
  });

  socket.on('marathon:pick', (p, ack) => {
    const error = lobby.pick(playerId, p?.gameId, p?.options);
    reply<object>(ack, error ? { ok: false, error } : { ok: true });
  });

  socket.on('tournament:game', (p, ack) => {
    const error = lobby.setTournamentGame(playerId, p?.gameId);
    reply<object>(ack, error ? { ok: false, error } : { ok: true });
  });

  socket.on('game:move', (move, ack) => {
    const error = lobby.move(playerId, move);
    reply<object>(ack, error ? { ok: false, error } : { ok: true });
  });

  socket.on('room:react', (p, ack) => {
    const error = lobby.react(playerId, p?.reaction);
    reply<object>(ack, error ? { ok: false, error } : { ok: true });
  });

  socket.on('stats:leaderboard', async (p, ack) => {
    const { gameId, friends } = lenient(leaderboardPayload, p);
    try {
      if (friends) {
        // Guests have no friends: an empty ranking.
        const only = (await accountById(playerId)) ? [playerId, ...(await friendIds(playerId))] : [];
        return reply(ack, { ok: true, rows: await leaderboard(gameId, 50, only) });
      }
      reply(ack, { ok: true, rows: await leaderboard(gameId) });
    } catch (e) {
      console.error('Leaderboard unavailable', e);
      reply(ack, { ok: false, error: msg('Leaderboard unavailable') });
    }
  });

  socket.on('stats:records', async (p, ack) => {
    const input = payload(recordsPayload, p);
    const levels: readonly string[] | undefined = input ? SOLO_RULES[input.gameId].levels : undefined;
    if (!input || !levels || (input.level === null ? levels.length > 0 : !levels.includes(input.level))) {
      return reply(ack, { ok: false, error: msg('Leaderboard unavailable') });
    }
    const { gameId, level } = input;
    try {
      // Guests have no friends: only their own record.
      const only = input.friends
        ? (await accountById(playerId))
          ? [playerId, ...(await friendIds(playerId))]
          : []
        : undefined;
      reply(ack, { ok: true, ...(await soloRecords(gameId, level, playerId, 50, only)) });
    } catch (e) {
      console.error('Records unavailable', e);
      reply(ack, { ok: false, error: msg('Leaderboard unavailable') });
    }
  });

  socket.on('stats:me', async (ack) => {
    try {
      reply(ack, { ok: true, stats: await playerStats(playerId) });
    } catch (e) {
      console.error('Stats unavailable', e);
      reply(ack, { ok: false, error: msg('Statistics unavailable') });
    }
  });

  socket.on('profile:get', async (p, ack) => {
    const input = payload(profilePayload, p);
    // Not a possible username: nobody has it.
    if (!input) return reply(ack, { ok: true, profile: null });
    try {
      reply(ack, { ok: true, profile: await publicProfile(input.username) });
    } catch (e) {
      console.error('Profile unavailable', e);
      reply(ack, { ok: false, error: msg('Profile unavailable') });
    }
  });

  socket.on('missions:me', async (ack) => {
    try {
      // Also records missions completed before they existed (e.g. past wins).
      reply(ack, { ok: true, missions: (await syncMissions(playerId)).missions });
    } catch (e) {
      console.error('Missions unavailable', e);
      reply(ack, { ok: false, error: msg('Missions unavailable') });
    }
  });

  socket.on('solo:finished', async (p, ack) => {
    const input = payload(soloPayload, p);
    if (!input) return reply(ack, { ok: false, error: msg('Invalid match') });
    if (soloSends.blocked(playerId))
      return reply(ack, { ok: false, error: msg('Too many games sent, try again later') });
    soloSends.hit(playerId);
    const valid: SoloResult[] = [];
    const invalid: string[] = [];
    for (const raw of input.results) {
      const result = checkSoloResult(raw);
      if (result) valid.push(result);
      else if (typeof (raw as { id?: unknown })?.id === 'string') invalid.push((raw as { id: string }).id);
    }
    const named = await playerName(input.name);
    let saved: Awaited<ReturnType<typeof recordSolo>>;
    try {
      // A guest using an account's name is saved with the default one.
      saved = await recordSolo(playerId, named.ok ? named.name : cleanName(undefined), valid);
    } catch (e) {
      console.error('Saving single-player games failed', e);
      return reply(ack, { ok: false, error: msg('Game not saved') });
    }
    reply(ack, { ok: true, saved: saved.saved, refused: [...saved.refused, ...invalid] });
    // Games sent again (their reply got lost) change nothing.
    if (saved.added === 0) return;
    syncMissions(playerId, saved.playedAt.slice(0, 10))
      .then(({ completed }) => io.to(personal(playerId)).emit('missions:changed', { completed }))
      .catch((e) => console.error('Updating missions failed', e));
  });

  socket.on('local:finished', async (p, ack) => {
    const input = payload(localPayload, p);
    if (!input) return reply(ack, { ok: false, error: msg('Invalid match') });
    if (localSends.blocked(playerId))
      return reply(ack, { ok: false, error: msg('Too many games sent, try again later') });
    localSends.hit(playerId);
    const valid: LocalGame[] = [];
    const refused: string[] = [];
    for (const raw of input.results) {
      const game = payload(localGame, raw);
      if (game) valid.push(game);
      else if (typeof (raw as { id?: unknown })?.id === 'string') refused.push((raw as { id: string }).id);
    }
    try {
      await recordLocal(playerId, valid);
    } catch (e) {
      console.error('Saving games played on the device failed', e);
      return reply(ack, { ok: false, error: msg('Game not saved') });
    }
    reply(ack, { ok: true, saved: valid.map((g) => g.id), refused });
  });

  socket.on('catalog:prefs', async (ack) => {
    try {
      reply(ack, { ok: true, prefs: await catalogPrefs(playerId) });
    } catch (e) {
      console.error('Catalog prefs unavailable', e);
      reply(ack, { ok: false, error: msg('Favorites unavailable') });
    }
  });

  socket.on('catalog:favorite', async (p, ack) => {
    const input = payload(favoritePayload, p);
    if (!input) return reply(ack, { ok: false, error: msg('Invalid game') });
    try {
      await setFavorite(playerId, input.gameId, input.favorite);
      reply(ack, { ok: true });
    } catch (e) {
      console.error('Saving favorite failed', e);
      reply(ack, { ok: false, error: msg('Favorite not saved, try again') });
    }
  });

  // --- Friends (accounts only) ---

  /** Runs a friends request for accounts, replying with a generic error if the database fails. */
  const friendly = async <T extends object>(ack: unknown, failure: string, run: () => Promise<Ack<T>>) => {
    try {
      if (!(await accountById(playerId))) return reply(ack, { ok: false, error: msg('Log in to have friends') });
      reply(ack, await run());
    } catch (e) {
      console.error('Friends request failed', e);
      reply(ack, { ok: false, error: failure });
    }
  };
  /** Both players reload their friends list (on every tab). */
  const friendsChanged = (other: string) => io.to([personal(playerId), personal(other)]).emit('friends:changed');

  socket.on('friends:list', (ack) =>
    friendly<{ view: FriendsView }>(ack, msg('Friends unavailable'), async () => {
      const links = await friendLinks(playerId);
      const push = await notifiable(
        links.friends.map((f) => f.id),
        'invite',
      );
      const friends = links.friends.map((f) => ({
        ...f,
        status: presence.status(f.id),
        gameId: presence.gameId(f.id),
        notifiable: push.has(f.id),
      }));
      return { ok: true, view: { ...links, friends } };
    }),
  );

  socket.on('friends:search', (p, ack) =>
    friendly(ack, msg('Search unavailable'), async () => {
      const { query } = lenient(searchPayload, p);
      return { ok: true, users: await searchUsers(playerId, query) };
    }),
  );

  socket.on('friends:request', (p, ack) =>
    friendly<object>(ack, msg('Request not sent, try again'), async () => {
      const other = payload(userPayload, p)?.userId;
      if (!other) return { ok: false, error: msg('Player not found') };
      // Accepting the request they sent is fine, a new one isn't.
      if (presence.isUnavailable(other) && !(await friendLinks(playerId)).incoming.some((u) => u.id === other))
        return { ok: false, error: msg('This player is unavailable: try again later') };
      const res = await requestFriend(playerId, other);
      if ('error' in res) return { ok: false, error: res.error };
      friendsChanged(other);
      void notifyFrom(other, res.accepted ? 'friend-accepted' : 'friend-request');
      return { ok: true };
    }),
  );

  socket.on('friends:respond', (p, ack) =>
    friendly<object>(ack, msg('Answer not saved, try again'), async () => {
      const input = payload(respondPayload, p);
      if (!input || !(await respondFriend(playerId, input.userId, input.accept))) {
        return { ok: false, error: msg('Request not found') };
      }
      friendsChanged(input.userId);
      if (input.accept) void notifyFrom(input.userId, 'friend-accepted');
      return { ok: true };
    }),
  );

  socket.on('friends:remove', (p, ack) =>
    friendly<object>(ack, msg('Friend not removed, try again'), async () => {
      const other = payload(userPayload, p)?.userId;
      if (!other) return { ok: false, error: msg('Player not found') };
      // Nothing to remove: don't make the other player reload.
      if (await removeFriend(playerId, other)) friendsChanged(other);
      return { ok: true };
    }),
  );

  socket.on('friends:invite', (p, ack) =>
    friendly<object>(ack, msg('Invite not sent, try again'), async () => {
      const input = payload(invitePayload, p);
      const other = input?.userId;
      if (!input || !other || !(await areFriends(playerId, other)))
        return { ok: false, error: msg('You can only invite your friends') };
      const status = presence.status(other);
      if (status === 'unavailable') return { ok: false, error: msg('Your friend is unavailable') };
      // Offline friends can still be invited if a notification reaches them.
      if (status === 'offline' && (await pushTargets(other, 'invite')).targets.length === 0) {
        return { ok: false, error: msg("Your friend isn't online") };
      }
      if (status === 'playing') return { ok: false, error: msg('Your friend is already playing') };
      // Per room: a new challenge (new room) can be sent at once.
      const pair = `${playerId}:${other}:${lobby.roomOf(playerId)?.code}`;
      if (reinvites.blocked(pair))
        return { ok: false, error: msg('You just invited this friend: try again in a moment') };
      const res = lobby.invite(playerId, other, input.team);
      if (!res.ok) return res;
      reinvites.hit(pair);
      const me = res.value.player(playerId)!;
      const invite = {
        from: { id: playerId, name: me.name, avatar: me.avatar },
        gameId: res.value.gameId,
        marathon: res.value.marathon !== null,
        tournament: res.value.tournament !== null,
        code: res.value.code,
        team: res.value.invites.get(other)?.team ?? false,
      };
      io.to(personal(other)).emit('friends:invited', invite);
      // Also on their devices: the app may be in the background or closed.
      void notify(other, { kind: 'invite', name: me.name, ...invite });
      return { ok: true };
    }),
  );

  /** Notifies `to` of something this player did, with their username. */
  const notifyFrom = async (to: string, kind: 'friend-request' | 'friend-accepted') => {
    if (presence.isUnavailable(to)) return;
    // Asking, withdrawing and asking again must not flood the other player's phone.
    const pair = `${kind}:${playerId}:${to}`;
    if (friendPushes.blocked(pair)) return;
    friendPushes.hit(pair);
    const me = await accountById(playerId).catch(() => null);
    if (me) await notify(to, { kind, name: me.username });
  };

  // --- Push notifications (accounts only) ---

  const sessionHash = sha256(String(socket.handshake.auth.token));
  const endpointOf = (p: unknown) => payload(endpointPayload, p)?.endpoint;

  socket.on('push:status', (p, ack) =>
    friendly<{ publicKey: string | null; subscribed: boolean; off: PushKind[] }>(
      ack,
      msg('Notifications not available'),
      async () => {
        const endpoint = endpointOf(p);
        const subscribed = !!pushPublicKey && !!endpoint && (await hasPushSubscription(playerId, endpoint));
        return { ok: true, publicKey: pushPublicKey, subscribed, off: await pushKindsOff(playerId) };
      },
    ),
  );

  socket.on('push:kind', (p, ack) =>
    friendly<{ off: PushKind[] }>(ack, msg('Choice not saved, try again'), async () => {
      const input = payload(pushKindPayload, p);
      if (!input) return { ok: false, error: msg('Choice not saved, try again') };
      return { ok: true, off: await setPushKind(playerId, input.kind, input.on) };
    }),
  );

  socket.on('push:subscribe', (p, ack) =>
    friendly<object>(ack, msg('Notifications not turned on, try again'), async () => {
      if (!pushPublicKey) return { ok: false, error: msg('Notifications not available') };
      if (pushSubscribes.blocked(playerId))
        return { ok: false, error: msg('Too many attempts: try again in a few minutes') };
      pushSubscribes.hit(playerId);
      // A tab still open after logging out elsewhere: its session is gone.
      if ((await sessionUser(sessionHash)) !== playerId)
        return { ok: false, error: msg('Log in again to turn on notifications') };
      const sub = payload(subscribePayload, p)?.subscription;
      if (!sub) return { ok: false, error: msg('Notifications not turned on, try again') };
      const { endpoint, keys } = sub;
      await addPushSubscription(playerId, sessionHash, { endpoint, ...keys });
      return { ok: true };
    }),
  );

  socket.on('push:unsubscribe', (p, ack) =>
    friendly<object>(ack, msg('Notifications not turned off, try again'), async () => {
      const endpoint = endpointOf(p);
      if (endpoint) await removePushSubscription(playerId, endpoint);
      return { ok: true };
    }),
  );

  socket.on('presence:local', (p) => {
    const { playing, gameId } = lenient(presencePayload, p);
    // Stopping is always accepted, so a status can't stay stuck on playing.
    if (playing) {
      if (localStarts.blocked(playerId)) return;
      localStarts.hit(playerId);
    }
    presence.setLocal(playerId, socket.id, playing, gameId);
  });

  socket.on('presence:hidden', (p) => presence.setHidden(playerId, socket.id, lenient(hiddenPayload, p).hidden));

  socket.on('presence:unavailable', (p, ack) =>
    friendly<object>(ack, msg('Choice not saved, try again'), async () => {
      const input = payload(unavailablePayload, p);
      if (!input) return { ok: false, error: msg('Choice not saved, try again') };
      const { unavailable } = input;
      if (unavailable) {
        if (unavailableStarts.blocked(playerId))
          return { ok: false, error: msg('Too many attempts: try again in a few minutes') };
        unavailableStarts.hit(playerId);
      }
      presence.setUnavailable(playerId, unavailable);
      io.to(personal(playerId)).emit('presence:unavailable', { unavailable });
      return { ok: true };
    }),
  );

  socket.on('friends:decline', (p) => {
    const inviter = lobby.decline(playerId, p?.code);
    if (!inviter) return;
    void accountById(playerId)
      .then((a) => a && io.to(personal(inviter)).emit('friends:declined', { name: a.username }))
      .catch((e) => console.error('Sending decline failed', e));
  });

  socket.on('disconnect', (reason) => {
    lobby.unwatch(socket.id);
    lobby.disconnect(playerId, socket.id);
    // A tab says goodbye when it closes (see socket.ts in the client): otherwise the connection was lost.
    const closed = reason === 'client namespace disconnect' || reason === 'server namespace disconnect';
    presence.disconnect(playerId, socket.id, !closed);
  });
});

await initDb();
await restoreSaved();
httpServer.listen(PORT, () => console.log(`TRUESAVE server on :${PORT} (${ENVIRONMENT})`));
// After a minute, so that on a deploy players tapping it reach this version, not the one shutting down.
setTimeout(() => void announceNewGames(), 60_000).unref();
