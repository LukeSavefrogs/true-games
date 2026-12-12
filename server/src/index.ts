import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Server } from 'socket.io';
import type { Ack, ClientToServer, ServerToClient } from '@veroplay/shared';
import { ENVIRONMENT } from './env';
import { initDb, leaderboard, playerStats, recordGame, upsertPlayer } from './db';
import { cleanName, Lobby } from './lobby';

const PORT = Number(process.env.PORT ?? 3001);

const app = express();
const httpServer = createServer(app);
const io = new Server<ClientToServer, ServerToClient, object, { playerId: string }>(httpServer);

app.get('/health', (_req, res) => {
  res.send('ok');
});

// In produzione il server serve anche la PWA compilata.
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
if (existsSync(dist)) {
  app.use(express.static(dist));
  app.use((_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

const lobby = new Lobby({
  // Ognuno riceve la propria vista: i giocatori non vedono i segreti altrui.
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
  finished: (room, result, participants) => {
    recordGame(
      room.gameId,
      participants.map((playerId) => ({
        playerId,
        name: room.player(playerId)?.name ?? 'Giocatore',
        outcome: result.winners.length === 0 ? 'draw' : result.winners.includes(playerId) ? 'win' : 'loss',
      })),
    ).catch((e) => console.error('Salvataggio risultati fallito', e));
  },
});

/**
 * Il client invia un token segreto (salvato nel browser); l'id pubblico del
 * giocatore ne è l'hash, così chi vede l'id non può impersonarlo.
 */
io.use((socket, next) => {
  const token: unknown = socket.handshake.auth?.token;
  if (typeof token !== 'string' || token.length < 16 || token.length > 128) {
    return next(new Error('Token mancante'));
  }
  socket.data.playerId = createHash('sha256').update(token).digest('hex').slice(0, 16);
  next();
});

const reply = <T extends object>(ack: unknown, r: Ack<T>) => {
  if (typeof ack === 'function') ack(r);
};

io.on('connection', (socket) => {
  const playerId = socket.data.playerId;

  const enter = (code: string) => {
    for (const r of socket.rooms) if (r !== socket.id) socket.leave(r);
    socket.join(code);
  };

  const rejoined = lobby.connect(playerId, socket.id);
  if (rejoined) enter(rejoined.code);

  socket.on('room:create', (p, ack) => {
    const res = lobby.create(playerId, socket.id, p?.name, p?.gameId);
    if (!res.ok) return reply(ack, res);
    lobby.unwatch(socket.id);
    void upsertPlayer(playerId, cleanName(p?.name)).catch((e) => console.error('Salvataggio giocatore fallito', e));
    enter(res.value.code);
    socket.emit('room:update', res.value.view(playerId));
    reply(ack, { ok: true, code: res.value.code });
  });

  socket.on('room:join', (p, ack) => {
    const res = lobby.join(playerId, socket.id, p?.name, p?.code);
    if (!res.ok) return reply(ack, res);
    lobby.unwatch(socket.id);
    void upsertPlayer(playerId, cleanName(p?.name)).catch((e) => console.error('Salvataggio giocatore fallito', e));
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
    for (const r of socket.rooms) if (r !== socket.id) socket.leave(r);
    lobby.unwatch(socket.id);
    lobby.leave(playerId);
  });

  socket.on('room:options', (p, ack) => {
    const error = lobby.setOptions(playerId, p?.options);
    reply(ack, error ? { ok: false, error } : { ok: true });
  });

  socket.on('game:start', (ack) => {
    const error = lobby.start(playerId);
    reply(ack, error ? { ok: false, error } : { ok: true });
  });

  socket.on('game:move', (move, ack) => {
    const error = lobby.move(playerId, move);
    reply(ack, error ? { ok: false, error } : { ok: true });
  });

  socket.on('stats:leaderboard', async (p, ack) => {
    const gameId = typeof p?.gameId === 'string' ? p.gameId : null;
    try {
      reply(ack, { ok: true, rows: await leaderboard(gameId) });
    } catch (e) {
      console.error('Classifica non disponibile', e);
      reply(ack, { ok: false, error: 'Classifica non disponibile' });
    }
  });

  socket.on('stats:me', async (ack) => {
    try {
      reply(ack, { ok: true, stats: await playerStats(playerId) });
    } catch (e) {
      console.error('Statistiche non disponibili', e);
      reply(ack, { ok: false, error: 'Statistiche non disponibili' });
    }
  });

  socket.on('disconnect', () => {
    lobby.unwatch(socket.id);
    lobby.disconnect(playerId, socket.id);
  });
});

await initDb();
httpServer.listen(PORT, () => console.log(`veroPlay server su :${PORT} (${ENVIRONMENT})`));
