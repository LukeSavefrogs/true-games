import {
  cleanOptions,
  defaultOptions,
  getGame,
  isGameId,
  isReaction,
  msg,
  type GameId,
  IDLE_SECONDS,
  pointsFor,
  seatTeams,
  type GameResult,
  type Outcome,
  type PlayerId,
  type PlayerLook,
  type Reaction,
  REACTION_COOLDOWN_MS,
  type RoomStatus,
  type RoomView,
} from '@veroplay/shared';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
/** How long before a disconnected player is removed from the room. */
const GRACE_MS = 30_000;
const GRACE_PLAYING_MS = 10 * 60_000;
/** Longest game counted for play time, so a forgotten tab doesn't farm avatars. */
const MAX_GAME_SECONDS = 2 * 60 * 60;
/** Leeway on the reaction cooldown, for network delays (the client waits the full time). */
const REACTION_SLACK_MS = 500;

/** Outcome and points of a participant in a finished game. */
export interface Award {
  playerId: PlayerId;
  outcome: Outcome;
  points: number;
}

/**
 * Time actually played: runs from the start, but a gap between moves only
 * counts up to IDLE_SECONDS, so the clock pauses while nobody plays (anti-AFK).
 */
export class GameClock {
  private activeMs = 0;
  private lastAt = 0;

  start(now = Date.now()) {
    this.activeMs = 0;
    this.lastAt = now;
  }

  /** A move was played. */
  tick(now = Date.now()) {
    this.activeMs += Math.min(Math.max(now - this.lastAt, 0), IDLE_SECONDS * 1000);
    this.lastAt = now;
  }

  get seconds() {
    return Math.min(MAX_GAME_SECONDS, Math.round(this.activeMs / 1000));
  }
}

/** Who won, drew or lost, and the points for a game played for `seconds`. */
export function awards(result: GameResult, participants: PlayerId[], seconds: number): Award[] {
  return participants.map((playerId) => {
    const outcome: Outcome =
      result.winners.length === 0 ? 'draw' : result.winners.includes(playerId) ? 'win' : 'loss';
    return { playerId, outcome, points: pointsFor(outcome, seconds) };
  });
}

/** Guests: no avatar, title or frame. */
const NO_LOOK: PlayerLook = { avatar: null, title: null, frame: null };

interface Player extends PlayerLook {
  id: PlayerId;
  name: string;
  /** Sockets showing the room (the player's tabs and devices that joined it). */
  sockets: Set<string>;
  timer?: ReturnType<typeof setTimeout>;
  /** When the player last sent a reaction (anti-spam). */
  reactedAt?: number;
}

export class Room {
  players: Player[] = [];
  spectators = new Set<string>(); // socket id
  status: RoomStatus = 'lobby';
  state: unknown = null;
  result: GameResult | null = null;
  /** Points of the last finished game, by player. */
  awarded: Record<PlayerId, number> | null = null;
  round = 0;
  /** Active time of the current game, for points and play time. */
  clock = new GameClock();
  /** Pending game deadline (e.g. a turn time limit). */
  deadline?: ReturnType<typeof setTimeout>;
  /** When the last move was played (real-time games stop when idle). */
  movedAt = 0;
  /** A real-time game standing still while a player is disconnected. */
  paused = false;
  options;
  /** Pending invites from friends: invitee -> who invited them. */
  invites = new Map<PlayerId, { from: PlayerId; team: boolean }>();
  /** Players who want to be in the same team (team invites). */
  partners: [PlayerId, PlayerId][] = [];

  constructor(
    readonly code: string,
    readonly gameId: GameId,
    public hostId: PlayerId,
  ) {
    this.options = defaultOptions(this.game.options);
  }

  get game() {
    return getGame(this.gameId);
  }

  player(id: PlayerId) {
    return this.players.find((p) => p.id === id);
  }

  /** Room view for a player (null = spectator). */
  view(viewer: PlayerId | null): RoomView {
    const { playerView } = this.game;
    return {
      code: this.code,
      gameId: this.gameId,
      hostId: this.hostId,
      players: this.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        title: p.title,
        frame: p.frame,
        connected: p.sockets.size > 0,
      })),
      minPlayers: this.game.minPlayers,
      maxPlayers: this.game.maxPlayers,
      spectators: this.spectators.size,
      status: this.status,
      options: this.options,
      state: this.state !== null && playerView ? playerView(this.state, viewer) : this.state,
      result: this.result,
      awarded: this.awarded,
      teams: this.game.teams?.(this.players.length) ?? null,
    };
  }
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };
const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const fail = <T>(error: string): Result<T> => ({ ok: false, error });

export function cleanName(name: unknown, fallback = 'Giocatore') {
  const n = typeof name === 'string' ? name.trim().slice(0, 20) : '';
  return n || fallback;
}

interface LobbyHooks {
  /** The room state changed. */
  changed(room: Room): void;
  /** A game ended after `seconds` of active play. */
  finished(room: Room, awards: Award[], seconds: number): void;
  /** The room was closed. */
  closed(room: Room): void;
  /** A player sent a reaction to the room. */
  reacted(room: Room, playerId: PlayerId, reaction: Reaction): void;
  /** A player left their room (or was removed after disconnecting). */
  left?(playerId: PlayerId): void;
}

export class Lobby {
  private rooms = new Map<string, Room>();
  private playerRoom = new Map<PlayerId, Room>();
  private spectatorRoom = new Map<string, Room>(); // socket id -> room

  constructor(private hooks: LobbyHooks) {}

  roomOf(playerId: PlayerId) {
    return this.playerRoom.get(playerId);
  }

  /** Refuses to pull a player out of a game they are playing. */
  private busy(playerId: PlayerId, code?: string): string | null {
    const current = this.playerRoom.get(playerId);
    return current?.status === 'playing' && current.code !== code ? msg('Finisci prima la partita in corso') : null;
  }

  create(playerId: PlayerId, socketId: string, name: unknown, look: PlayerLook | null, gameId: unknown): Result<Room> {
    if (!isGameId(gameId)) return fail(msg('Gioco sconosciuto'));
    const busy = this.busy(playerId);
    if (busy) return fail(busy);
    this.leave(playerId);
    const room = new Room(this.newCode(), gameId, playerId);
    this.rooms.set(room.code, room);
    this.addPlayer(room, playerId, socketId, name, look);
    return ok(room);
  }

  join(playerId: PlayerId, socketId: string, name: unknown, look: PlayerLook | null, code: unknown): Result<Room> {
    if (typeof code !== 'string') return fail(msg('Codice non valido'));
    const room = this.rooms.get(code.trim().toUpperCase());
    if (!room) return fail(msg('Stanza non trovata'));

    const existing = room.player(playerId);
    if (existing) {
      existing.name = cleanName(name, existing.name);
      Object.assign(existing, look ?? NO_LOOK);
      this.attach(existing, socketId);
      this.hooks.changed(room);
      return ok(room);
    }
    if (room.status === 'playing') return fail(msg('Partita già in corso'));
    if (room.players.length >= room.game.maxPlayers) return fail(msg('La stanza è piena'));
    const busy = this.busy(playerId, room.code);
    if (busy) return fail(busy);

    this.leave(playerId);
    this.addPlayer(room, playerId, socketId, name, look);
    return ok(room);
  }

  watch(socketId: string, code: unknown): Result<Room> {
    if (typeof code !== 'string') return fail(msg('Codice non valido'));
    const room = this.rooms.get(code.trim().toUpperCase());
    if (!room) return fail(msg('Stanza non trovata'));
    this.unwatch(socketId);
    room.spectators.add(socketId);
    this.spectatorRoom.set(socketId, room);
    this.hooks.changed(room);
    return ok(room);
  }

  unwatch(socketId: string) {
    const room = this.spectatorRoom.get(socketId);
    if (!room) return;
    room.spectators.delete(socketId);
    this.spectatorRoom.delete(socketId);
    this.hooks.changed(room);
  }

  /**
   * Takes the player out of their room. With `socketId`, only if that socket
   * is in the room: another tab leaving its page doesn't end the game.
   */
  leave(playerId: PlayerId, socketId?: string) {
    const room = this.playerRoom.get(playerId);
    if (!room) return;
    if (socketId !== undefined && !room.player(playerId)?.sockets.has(socketId)) return;
    this.removePlayer(room, playerId);
  }

  /**
   * `from` invites `to` into their room; with `team` (games in couples) they
   * will play as partners. Whether they are friends is checked by the caller.
   */
  invite(from: PlayerId, to: PlayerId, team = false): Result<Room> {
    const room = this.playerRoom.get(from);
    if (!room) return fail(msg('Non sei in una stanza'));
    if (room.status === 'playing') return fail(msg('Partita già in corso'));
    if (room.player(to)) return fail(msg('È già nella stanza'));
    if (room.players.length >= room.game.maxPlayers) return fail(msg('La stanza è piena'));
    room.invites.set(to, { from, team: team && !!room.game.teams?.(room.game.maxPlayers) });
    return ok(room);
  }

  /** `to` turns down the invite to room `code`: returns who had invited them. */
  decline(to: PlayerId, code: unknown): PlayerId | null {
    const room = typeof code === 'string' ? this.rooms.get(code) : undefined;
    const invite = room?.invites.get(to);
    if (!room || !invite) return null;
    room.invites.delete(to);
    return invite.from;
  }

  setOptions(playerId: PlayerId, raw: unknown): string | null {
    const room = this.playerRoom.get(playerId);
    if (!room) return msg('Non sei in una stanza');
    if (room.hostId !== playerId) return msg("Solo l'host può cambiare le regole");
    if (room.status === 'playing') return msg('Partita in corso');
    room.options = cleanOptions(room.game.options, raw);
    this.hooks.changed(room);
    return null;
  }

  start(playerId: PlayerId): string | null {
    const room = this.playerRoom.get(playerId);
    if (!room) return msg('Non sei in una stanza');
    if (room.status === 'playing') return msg('Partita già in corso');
    // The first game is started by the host, a rematch by anyone.
    if (room.hostId !== playerId && room.status !== 'finished') return msg("Solo l'host può avviare la partita");
    if (room.players.length < room.game.minPlayers) {
      // Every game starts with 2 players: a generic message for any other minimum.
      return room.game.minPlayers === 2 ? msg('Servono almeno 2 giocatori') : msg('Non ci sono abbastanza giocatori');
    }
    const invalid = room.game.checkPlayers?.(room.players.length);
    if (invalid) return invalid;
    // Each rematch changes who starts.
    const ids = room.players.map((p) => p.id);
    const shift = room.round % ids.length;
    try {
      room.state = room.game.setup([...ids.slice(shift), ...ids.slice(0, shift)], room.options);
    } catch (e) {
      // The rules can refuse to start (e.g. a disallowed number of players).
      return e instanceof Error ? e.message : msg('Impossibile avviare la partita');
    }
    room.round++;
    room.clock.start();
    room.movedAt = Date.now();
    room.paused = false;
    room.status = 'playing';
    room.result = null;
    room.awarded = null;
    this.settle(room);
    return null;
  }

  move(playerId: PlayerId, move: unknown): string | null {
    const room = this.playerRoom.get(playerId);
    if (!room || room.status !== 'playing') return msg('Nessuna partita in corso');
    const check = room.game.checkMove(room.state, move, playerId);
    if (!check.ok) return check.error;
    room.state = room.game.applyMove(room.state, check.move, playerId);
    room.clock.tick();
    room.movedAt = Date.now();
    // Real time: the next tick sends the move along with the rest.
    if (room.game.realtime && !room.game.result(room.state)) return null;
    this.settle(room);
    return null;
  }

  react(playerId: PlayerId, reaction: unknown, now = Date.now()): string | null {
    const room = this.playerRoom.get(playerId);
    const p = room?.player(playerId);
    if (!room || !p) return msg('Non sei in una stanza');
    if (!isReaction(reaction)) return msg('Reazione non valida');
    if (p.reactedAt !== undefined && now - p.reactedAt < REACTION_COOLDOWN_MS - REACTION_SLACK_MS) return msg('Aspetta un attimo');
    p.reactedAt = now;
    this.hooks.reacted(room, playerId, reaction);
    return null;
  }

  /** After the state changed: ends the game if it's over, then arms its deadline. */
  private settle(room: Room) {
    room.result = room.game.result(room.state);
    if (room.result) {
      room.status = 'finished';
      const seconds = room.clock.seconds;
      const list = awards(room.result, room.game.participants(room.state), seconds);
      room.awarded = Object.fromEntries(list.map((a) => [a.playerId, a.points]));
      this.hooks.finished(room, list, seconds);
    }
    this.hooks.changed(room);
    this.arm(room);
  }

  private arm(room: Room) {
    clearTimeout(room.deadline);
    room.deadline = undefined;
    const { deadline, expire } = room.game;
    if (room.status !== 'playing' || !deadline || !expire) return;
    const at = deadline(room.state);
    if (at === null) return;
    // A time limit passing isn't a move: it doesn't count as active time.
    room.deadline = setTimeout(() => {
      room.deadline = undefined;
      if (room.status !== 'playing' || !this.rooms.has(room.code)) return;
      const now = Date.now();
      if (room.game.realtime && this.idle(room, now)) return;
      room.state = expire(room.state, now);
      this.settle(room);
    }, Math.max(0, at - Date.now()));
  }

  /**
   * Real time: interrupts a game nobody plays any more, and holds it still
   * while a player is disconnected. True when the tick is over.
   */
  private idle(room: Room, now: number): boolean {
    if (now - room.movedAt > IDLE_SECONDS * 1000) {
      this.interrupt(room);
      this.hooks.changed(room);
      return true;
    }
    const away = room.players.some((p) => p.sockets.size === 0);
    if (!away || !room.game.pause) {
      room.paused = false;
      return false;
    }
    room.state = room.game.pause(room.state, now);
    // Sent once when it stops, then quiet until the player is back.
    if (!room.paused) this.hooks.changed(room);
    room.paused = true;
    this.arm(room);
    return true;
  }

  /** Back to the room without a result: nobody gets points. */
  private interrupt(room: Room) {
    clearTimeout(room.deadline);
    room.deadline = undefined;
    room.status = 'lobby';
    room.state = null;
    room.result = null;
    room.awarded = null;
    room.paused = false;
  }

  /**
   * The socket no longer shows the room (closed, or now a spectator screen).
   * When it was the player's last one, they are removed after a grace period.
   */
  disconnect(playerId: PlayerId, socketId: string) {
    const room = this.playerRoom.get(playerId);
    const p = room?.player(playerId);
    if (!room || !p || !p.sockets.delete(socketId)) return;
    if (p.sockets.size === 0) {
      const delay = room.status === 'playing' ? GRACE_PLAYING_MS : GRACE_MS;
      p.timer = setTimeout(() => this.removePlayer(room, playerId), delay);
    }
    this.hooks.changed(room);
  }

  private attach(p: Player, socketId: string) {
    clearTimeout(p.timer);
    p.timer = undefined;
    p.sockets.add(socketId);
  }

  private addPlayer(room: Room, id: PlayerId, socketId: string, name: unknown, look: PlayerLook | null) {
    room.players.push({ id, name: cleanName(name), ...(look ?? NO_LOOK), sockets: new Set([socketId]) });
    this.playerRoom.set(id, room);
    const invite = room.invites.get(id);
    room.invites.delete(id);
    if (invite?.team && room.player(invite.from)) room.partners.push([invite.from, id]);
    this.seat(room);
    this.hooks.changed(room);
  }

  /** In team games, seats partners in the same team (before the game starts). */
  private seat(room: Room) {
    const pattern = room.game.teams?.(room.players.length);
    if (!pattern || room.status === 'playing') return;
    const order = seatTeams(room.players.map((p) => p.id), pattern, room.partners);
    room.players = order.map((id) => room.player(id)!);
  }

  private removePlayer(room: Room, id: PlayerId) {
    const p = room.player(id);
    if (!p) return;
    clearTimeout(p.timer);
    room.players = room.players.filter((x) => x !== p);
    room.partners = room.partners.filter((pair) => !pair.includes(id));
    this.playerRoom.delete(id);
    this.hooks.left?.(id);
    if (room.players.length === 0) {
      clearTimeout(room.deadline);
      this.rooms.delete(room.code);
      for (const s of room.spectators) this.spectatorRoom.delete(s);
      this.hooks.closed(room);
      return;
    }
    if (room.hostId === id) room.hostId = room.players[0].id;
    if (room.status === 'playing') this.interrupt(room);
    this.seat(room);
    this.hooks.changed(room);
  }

  private newCode() {
    let code: string;
    do {
      code = Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
    } while (this.rooms.has(code));
    return code;
  }
}
