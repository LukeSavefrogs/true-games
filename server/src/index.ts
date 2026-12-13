import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Server } from 'socket.io';
import { isGameId, msg, type Ack, type ClientToServer, type ServerToClient } from '@veroplay/shared';
import { authRouter, guestId, isValidToken, resolvePlayer } from './auth';
import { ENVIRONMENT } from './env';
import {
  accountById,
  catalogPrefs,
  initDb,
  isUsername,
  leaderboard,
  playerStats,
  recordGame,
  setFavorite,
  syncMissions,
  upsertPlayer,
} from './db';
import { cleanName, Lobby } from './lobby';

const PORT = Number(process.env.PORT ?? 3001);

const app = express();
const httpServer = createServer(app);
const io = new Server<ClientToServer, ServerToClient, object, { playerId: string }>(httpServer);

// Number of reverse proxies in front of the server (1 on Render or behind the
// tunnel), so req.ip is the client's address for rate limiting. Off by default:
// without a proxy, X-Forwarded-For would let clients pick their own IP.
const trustProxy = Number(process.env.TRUST_PROXY ?? 0);
if (!Number.isInteger(trustProxy) || trustProxy < 0) throw new Error('TRUST_PROXY must be a whole number');
app.set('trust proxy', trustProxy);

app.get('/health', (_req, res) => {
  res.send('ok');
});

app.use('/api/auth', authRouter);

// In production the server also serves the built PWA.
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
if (existsSync(dist)) {
  app.use(express.static(dist));
  app.use((_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

const lobby = new Lobby({
  // Everyone gets their own view: players don't see others' secrets.
  changed: (room) => {
    for (const p of room.players) {
      if (p.socketId) io.to(p.socketId).emit('room:update', room.view(p.id));
    }
    const publicView = room.view(null);
    for (const s of room.spectators) io.to(s).emit('room:update', publicView);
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
      awards.map((a) => ({ ...a, name: room.player(a.playerId)?.name ?? 'Giocatore' })),
      seconds,
    )
      .then((playedAt) => {
        // Missions of the day the game was played, even if it ended just past midnight.
        for (const { playerId } of awards) {
          syncMissions(playerId, playedAt.slice(0, 10))
            .then(({ completed }) => io.to(personalRoom(playerId)).emit('missions:changed', { completed }))
            .catch((e) => console.error('Updating missions failed', e));
        }
      })
      .catch((e) => console.error('Saving results failed', e));
  },
});

/**
 * The client sends a secret token (stored in the browser). The player id is
 * its account if logged in, otherwise derived from the token's hash (guest),
 * so whoever sees the id can't impersonate them.
 */
io.use(async (socket, next) => {
  const token: unknown = socket.handshake.auth?.token;
  if (!isValidToken(token)) return next(new Error('Token mancante'));
  try {
    socket.data.playerId = await resolvePlayer(token);
    next();
  } catch (e) {
    // Database down: keep the game playable, as a guest.
    console.error('Resolving player failed', e);
    socket.data.playerId = guestId(token);
    next();
  }
});

/** Socket.IO room of all the devices of a player, for messages about them. */
const personalRoom = (playerId: string) => `player:${playerId}`;

const reply = <T extends object>(ack: unknown, r: Ack<T>) => {
  if (typeof ack === 'function') ack(r);
};

io.on('connection', (socket) => {
  const playerId = socket.data.playerId;
  const personal = personalRoom(playerId);
  void socket.join(personal);

  /** Leaves the game room, if any (not its own rooms). */
  const exit = () => {
    for (const r of socket.rooms) if (r !== socket.id && r !== personal) void socket.leave(r);
  };
  const enter = (code: string) => {
    exit();
    void socket.join(code);
  };

  /**
   * Name and avatar shown in rooms and in the leaderboard: always the
   * username for accounts; guests can't take an account's username.
   */
  const playerName = async (raw: unknown): Promise<Ack<{ name: string; avatar: string | null }>> => {
    try {
      const account = await accountById(playerId);
      if (account) return { ok: true, name: account.username, avatar: account.avatar };
      const name = cleanName(raw);
      if (await isUsername(name)) {
        return { ok: false, error: msg('"{name}" è il nome di un account: accedi o scegli un altro nome'), params: { name } };
      }
      return { ok: true, name, avatar: null };
    } catch (e) {
      // Database down: allow the name rather than blocking the game.
      console.error('Checking player name failed', e);
      return { ok: true, name: cleanName(raw), avatar: null };
    }
  };

  const rejoined = lobby.connect(playerId, socket.id);
  if (rejoined) enter(rejoined.code);

  socket.on('room:create', async (p, ack) => {
    const named = await playerName(p?.name);
    // Disconnected while waiting for the database: don't seat a dead socket.
    if (!socket.connected) return;
    if (!named.ok) return reply(ack, named);
    const res = lobby.create(playerId, socket.id, named.name, named.avatar, p?.gameId);
    if (!res.ok) return reply(ack, res);
    lobby.unwatch(socket.id);
    void upsertPlayer(playerId, named.name).catch((e) => console.error('Saving player failed', e));
    enter(res.value.code);
    socket.emit('room:update', res.value.view(playerId));
    reply(ack, { ok: true, code: res.value.code });
  });

  socket.on('room:join', async (p, ack) => {
    const named = await playerName(p?.name);
    if (!socket.connected) return;
    if (!named.ok) return reply(ack, named);
    const res = lobby.join(playerId, socket.id, named.name, named.avatar, p?.code);
    if (!res.ok) return reply(ack, res);
    lobby.unwatch(socket.id);
    void upsertPlayer(playerId, named.name).catch((e) => console.error('Saving player failed', e));
    enter(res.value.code);
    socket.emit('room:update', res.value.view(playerId));
    reply(ack, { ok: true, code: res.value.code, you: playerId });
  });

  socket.on('room:watch', (p, ack) => {
    const res = lobby.watch(socket.id, p?.code);
    if (!res.ok) return reply(ack, res);
    enter(res.value.code);
    socket.emit('room:update', res.value.view(null));
    reply(ack, { ok: true, code: res.value.code });
  });

  socket.on('room:leave', () => {
    exit();
    lobby.unwatch(socket.id);
    lobby.leave(playerId);
  });

  socket.on('room:options', (p, ack) => {
    const error = lobby.setOptions(playerId, p?.options);
    reply<object>(ack, error ? { ok: false, error } : { ok: true });
  });

  socket.on('game:start', (ack) => {
    const error = lobby.start(playerId);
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
    const gameId = typeof p?.gameId === 'string' ? p.gameId : null;
    try {
      reply(ack, { ok: true, rows: await leaderboard(gameId) });
    } catch (e) {
      console.error('Leaderboard unavailable', e);
      reply(ack, { ok: false, error: msg('Classifica non disponibile') });
    }
  });

  socket.on('stats:me', async (ack) => {
    try {
      reply(ack, { ok: true, stats: await playerStats(playerId) });
    } catch (e) {
      console.error('Stats unavailable', e);
      reply(ack, { ok: false, error: msg('Statistiche non disponibili') });
    }
  });

  socket.on('missions:me', async (ack) => {
    try {
      // Also records missions completed before they existed (e.g. past wins).
      reply(ack, { ok: true, missions: (await syncMissions(playerId)).missions });
    } catch (e) {
      console.error('Missions unavailable', e);
      reply(ack, { ok: false, error: msg('Missioni non disponibili') });
    }
  });

  socket.on('catalog:prefs', async (ack) => {
    try {
      reply(ack, { ok: true, prefs: await catalogPrefs(playerId) });
    } catch (e) {
      console.error('Catalog prefs unavailable', e);
      reply(ack, { ok: false, error: msg('Preferiti non disponibili') });
    }
  });

  socket.on('catalog:favorite', async (p, ack) => {
    if (!isGameId(p?.gameId) || typeof p?.favorite !== 'boolean') return reply(ack, { ok: false, error: msg('Gioco non valido') });
    try {
      await setFavorite(playerId, p.gameId, p.favorite);
      reply(ack, { ok: true });
    } catch (e) {
      console.error('Saving favorite failed', e);
      reply(ack, { ok: false, error: msg('Preferito non salvato, riprova') });
    }
  });

  socket.on('disconnect', () => {
    lobby.unwatch(socket.id);
    lobby.disconnect(playerId, socket.id);
  });
});

await initDb();
httpServer.listen(PORT, () => console.log(`TRUESAVE server on :${PORT} (${ENVIRONMENT})`));
