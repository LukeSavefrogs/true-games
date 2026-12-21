import {
  cleanOptions,
  defaultOptions,
  getGame,
  isGameId,
  isLang,
  isMarathonLength,
  isReaction,
  marathonBonus,
  MARATHON_PLAYERS,
  marathonGames,
  marathonNext,
  marathonOutcome,
  marathonPicker,
  msg,
  newMarathon,
  pickGame,
  recordMarathonGame,
  type AwayGame,
  type Lang,
  type Marathon,
  type GameId,
  type GameOptions,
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
  randomInt,
} from '@veroplay/shared';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
/** How long before a disconnected player is removed from the room. */
const GRACE_MS = 30_000;
const GRACE_PLAYING_MS = 10 * 60_000;
/**
 * The same while nobody else is connected either: phones drop the connection
 * in the background, e.g. while the host sends the room's link to a friend.
 */
const GRACE_EMPTY_MS = 30 * 60_000;
/** Longest game counted for play time, so a forgotten tab doesn't farm avatars. */
const MAX_GAME_SECONDS = 2 * 60 * 60;
/** Leeway on the reaction cooldown, for network delays (the client waits the full time). */
const REACTION_SLACK_MS = 500;
/** After a restart, time limits wait at least this long: players need to reconnect first. */
const RESUME_GRACE_MS = 20_000;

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
    this.resume(0, now);
  }

  /** Goes on from `activeMs` already played (a game restored after a restart). */
  resume(activeMs: number, now = Date.now()) {
    this.activeMs = activeMs;
    this.lastAt = now;
  }

  /** Active time so far, to save the game. */
  get ms() {
    return this.activeMs;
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
    const outcome: Outcome = result.winners.length === 0 ? 'draw' : result.winners.includes(playerId) ? 'win' : 'loss';
    return { playerId, outcome, points: pointsFor(outcome, seconds) };
  });
}

/** A marathon being played in a room, with the points its games gave. */
interface RoomMarathon extends Marathon {
  points: Record<PlayerId, number>;
  /** Language for games with words (e.g. L'Impiccato). */
  lang: Lang | null;
  /** Active play time of its games so far: the bonus needs enough of it. */
  seconds: number;
  /** Rules of each game in `picks`, set by whoever picked it. */
  options: GameOptions[];
}

/** Guests: no avatar, title or frame. */
const NO_LOOK: PlayerLook = { avatar: null, title: null, frame: null };

/**
 * A room saved when the server shuts down (e.g. a deploy), to be restored
 * by the next one. Plain JSON: game states are plain data.
 */
export interface RoomSnapshot {
  code: string;
  gameId: GameId;
  hostId: PlayerId;
  /** `tab` is missing in snapshots of older servers. */
  players: (PlayerLook & { id: PlayerId; name: string; tab?: string | null })[];
  status: RoomStatus;
  state: unknown;
  result: GameResult | null;
  awarded: Record<PlayerId, number> | null;
  round: number;
  activeMs: number;
  options: unknown;
  partners: [PlayerId, PlayerId][];
  marathon: RoomMarathon | null;
  /** Missing in snapshots of older servers. */
  rematch?: PlayerId[];
  gone?: (PlayerLook & { id: PlayerId; name: string })[];
}

interface Player extends PlayerLook {
  id: PlayerId;
  name: string;
  socketId: string | null;
  /** The browser tab seated here, also while it's away (null for older clients). */
  tab: string | null;
  /** Kept for longer because nobody else was connected either. */
  waiting?: boolean;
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
  /** Restored after a restart: time limits don't expire before this. */
  resumeAt = 0;
  options;
  /** Pending invites from friends: invitee -> who invited them. */
  invites = new Map<PlayerId, { from: PlayerId; team: boolean }>();
  /** Players who want to be in the same team (team invites). */
  partners: [PlayerId, PlayerId][] = [];
  /** After a game: who asked for the rematch. It starts once every player has. */
  rematch = new Set<PlayerId>();
  /** After a game: players who left the room since it ended. */
  gone: (PlayerLook & { id: PlayerId; name: string })[] = [];

  /** Set in marathon rooms, where `gameId` changes from game to game. */
  marathon: RoomMarathon | null = null;

  constructor(
    readonly code: string,
    public gameId: GameId,
    public hostId: PlayerId,
  ) {
    this.options = defaultOptions(this.game.options);
  }

  get game() {
    return getGame(this.gameId);
  }

  get minPlayers() {
    return this.marathon ? MARATHON_PLAYERS : this.game.minPlayers;
  }

  get maxPlayers() {
    return this.marathon ? MARATHON_PLAYERS : this.game.maxPlayers;
  }

  /** Switches the room to a marathon's next game, with the rules its picker chose. */
  useGame(gameId: GameId, options: GameOptions) {
    this.gameId = gameId;
    this.options = cleanOptions(this.game.options, options);
  }

  /** Back to an empty draft, e.g. when a player leaves or to play another marathon. */
  resetMarathon() {
    if (!this.marathon) return;
    this.marathon = {
      ...newMarathon(this.marathon.length),
      points: {},
      lang: this.marathon.lang,
      seconds: 0,
      options: [],
    };
  }

  player(id: PlayerId) {
    return this.players.find((p) => p.id === id);
  }

  snapshot(): RoomSnapshot {
    return {
      code: this.code,
      gameId: this.gameId,
      hostId: this.hostId,
      players: this.players.map(({ id, name, avatar, title, frame, tab }) => ({ id, name, avatar, title, frame, tab })),
      status: this.status,
      state: this.state,
      result: this.result,
      awarded: this.awarded,
      round: this.round,
      activeMs: this.clock.ms,
      options: this.options,
      partners: this.partners,
      marathon: this.marathon,
      rematch: [...this.rematch],
      gone: this.gone,
    };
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
        connected: p.socketId !== null,
      })),
      minPlayers: this.minPlayers,
      maxPlayers: this.maxPlayers,
      spectators: this.spectators.size,
      status: this.status,
      options: this.options,
      state: this.state !== null && playerView ? playerView(this.state, viewer) : this.state,
      result: this.result,
      awarded: this.awarded,
      teams: this.game.teams?.(this.players.length, this.options) ?? null,
      marathon: this.marathon && {
        length: this.marathon.length,
        picks: this.marathon.picks,
        results: this.marathon.results,
        points: this.marathon.points,
        options: this.marathon.options,
        outcome: marathonView(this.marathon),
      },
      rematch: [...this.rematch],
      gone: this.gone.map((p) => ({ ...p, connected: false })),
    };
  }
}

function marathonView(m: RoomMarathon): { winner: PlayerId | null; bonus: number } | null {
  const outcome = marathonOutcome(m);
  return (
    outcome && {
      winner: outcome.winner,
      bonus: outcome.winner ? marathonBonus(m.length, m.results.length, m.seconds) : 0,
    }
  );
}

/** Refusal while the server shuts down: the next one takes over in a moment. */
const UPDATING = msg('Server in aggiornamento, riprova tra poco');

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
  /** A marathon ended with a winner, who earns `bonus` points. */
  marathonWon?(room: Room, winner: PlayerId, bonus: number): void;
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
  /** Shutting down: rooms are saved and nothing may change them any more. */
  private frozen = false;

  constructor(private hooks: LobbyHooks) {}

  roomOf(playerId: PlayerId) {
    return this.playerRoom.get(playerId);
  }

  has(code: unknown) {
    return typeof code === 'string' && this.rooms.has(code.trim().toUpperCase());
  }

  /**
   * Stops every room for a shutdown (timers off, changes refused) and
   * returns them, to be saved and restored by the next server.
   */
  freeze(): RoomSnapshot[] {
    this.frozen = true;
    for (const room of this.rooms.values()) {
      clearTimeout(room.deadline);
      room.deadline = undefined;
      for (const p of room.players) {
        clearTimeout(p.timer);
        p.timer = undefined;
      }
    }
    return [...this.rooms.values()].map((room) => room.snapshot());
  }

  /**
   * Brings back a room saved by a previous server. Its players are away
   * until they reconnect, as after a disconnection. Refused (false) if the
   * code is already in use here, or one of its players is in a game here.
   * A player only waiting in another room (e.g. opened during the deploy)
   * leaves it: the game in progress comes first.
   */
  restore(s: RoomSnapshot, now = Date.now()): boolean {
    if (this.frozen || !isGameId(s.gameId) || s.players.length === 0 || this.rooms.has(s.code)) return false;
    if (s.players.some((p) => this.playerRoom.get(p.id)?.status === 'playing')) return false;
    const room = new Room(s.code, s.gameId, s.hostId);
    room.players = s.players.map((p) => ({ ...p, tab: p.tab ?? null, socketId: null }));
    room.status = s.status;
    room.state = s.state;
    room.result = s.result;
    room.awarded = s.awarded;
    room.round = s.round;
    room.options = cleanOptions(room.game.options, s.options);
    room.partners = s.partners;
    room.marathon = s.marathon;
    room.rematch = new Set(s.rematch ?? []);
    room.gone = s.gone ?? [];
    try {
      // A state the rules no longer understand (they changed in the update): drop it.
      if (room.state !== null) room.game.result(room.state);
    } catch {
      return false;
    }
    for (const p of s.players) this.leave(p.id);
    room.clock.resume(s.activeMs, now);
    room.movedAt = now;
    room.resumeAt = now + RESUME_GRACE_MS;
    this.rooms.set(room.code, room);
    for (const p of room.players) {
      this.playerRoom.set(p.id, room);
      this.away(room, p);
    }
    this.arm(room);
    return true;
  }

  /** Refuses to pull a player out of a game they are playing. */
  private busy(playerId: PlayerId, code?: string): string | null {
    const current = this.playerRoom.get(playerId);
    // A game whose tab is gone can be given up for another one.
    const seated = !!current?.player(playerId)?.socketId;
    return seated && current?.status === 'playing' && current.code !== code
      ? msg('Finisci prima la partita in corso')
      : null;
  }

  /** With `marathon` (`{ length, lang? }`, untrusted), a marathon room: `gameId` is ignored. */
  create(
    playerId: PlayerId,
    socketId: string,
    name: unknown,
    look: PlayerLook | null,
    gameId: unknown,
    marathon?: unknown,
    tab: string | null = null,
  ): Result<Room> {
    const m = marathon && typeof marathon === 'object' ? (marathon as { length?: unknown; lang?: unknown }) : null;
    if (m) {
      if (!isMarathonLength(m.length)) return fail(msg('Maratona non valida'));
      gameId = marathonGames()[0];
    }
    if (!isGameId(gameId)) return fail(msg('Gioco sconosciuto'));
    if (this.frozen) return fail(UPDATING);
    const busy = this.busy(playerId);
    if (busy) return fail(busy);
    this.leave(playerId);
    const room = new Room(this.newCode(), gameId, playerId);
    if (m && isMarathonLength(m.length)) {
      room.marathon = {
        ...newMarathon(m.length),
        points: {},
        lang: isLang(m.lang) ? m.lang : null,
        seconds: 0,
        options: [],
      };
    }
    this.rooms.set(room.code, room);
    this.addPlayer(room, playerId, socketId, name, look, tab);
    return ok(room);
  }

  join(
    playerId: PlayerId,
    socketId: string,
    name: unknown,
    look: PlayerLook | null,
    code: unknown,
    tab: string | null = null,
  ): Result<Room> {
    if (typeof code !== 'string') return fail(msg('Codice non valido'));
    const room = this.rooms.get(code.trim().toUpperCase());
    if (!room) return fail(msg('Stanza non trovata'));
    if (this.frozen) return fail(UPDATING);

    const existing = room.player(playerId);
    if (existing) {
      existing.name = cleanName(name, existing.name);
      Object.assign(existing, look ?? NO_LOOK);
      existing.tab = tab;
      this.attach(room, existing, socketId);
      this.hooks.changed(room);
      return ok(room);
    }
    if (room.status === 'playing') return fail(msg('Partita già in corso'));
    if (room.players.length >= room.maxPlayers) return fail(msg('La stanza è piena'));
    const busy = this.busy(playerId, room.code);
    if (busy) return fail(busy);

    this.leave(playerId);
    this.addPlayer(room, playerId, socketId, name, look, tab);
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
   * With `tab`, only if that tab holds the seat: the player's other tabs and
   * devices, open on other pages, don't take them out of their room. With
   * the room's `code` (untrusted) they leave it on purpose, from any tab.
   */
  leave(playerId: PlayerId, tab?: string | null, code?: unknown) {
    if (this.frozen) return;
    const room = this.playerRoom.get(playerId);
    if (!room) return;
    if (tab !== undefined && room.code !== code && room.player(playerId)?.tab !== tab) return;
    this.removePlayer(room, playerId);
  }

  /**
   * `from` invites `to` into their room; with `team` (games in couples) they
   * will play as partners. Whether they are friends is checked by the caller.
   */
  invite(from: PlayerId, to: PlayerId, team = false): Result<Room> {
    if (this.frozen) return fail(UPDATING);
    const room = this.playerRoom.get(from);
    if (!room) return fail(msg('Non sei in una stanza'));
    if (room.status === 'playing') return fail(msg('Partita già in corso'));
    if (room.player(to)) return fail(msg('È già nella stanza'));
    if (room.players.length >= room.maxPlayers) return fail(msg('La stanza è piena'));
    room.invites.set(to, {
      from,
      team: team && !room.marathon && !!room.game.teams?.(room.game.maxPlayers, room.options),
    });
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
    if (this.frozen) return UPDATING;
    const room = this.playerRoom.get(playerId);
    if (!room) return msg('Non sei in una stanza');
    if (room.hostId !== playerId) return msg("Solo l'host può cambiare le regole");
    if (room.status === 'playing') return msg('Partita in corso');
    if (room.marathon) return msg('Nella maratona le regole si scelgono insieme al gioco');
    room.options = cleanOptions(room.game.options, raw);
    // The variants can turn the teams on or off (e.g. Domino in 4).
    this.seat(room);
    this.hooks.changed(room);
    return null;
  }

  /**
   * In a marathon room, the drafting player adds `gameId` to the queue, with
   * its rules (`options`, untrusted): the standard ones where missing.
   */
  pick(playerId: PlayerId, gameId: unknown, options?: unknown): string | null {
    if (this.frozen) return UPDATING;
    const room = this.playerRoom.get(playerId);
    if (!room) return msg('Non sei in una stanza');
    const m = room.marathon;
    if (!m) return msg('Non è una maratona');
    if (room.players.length < MARATHON_PLAYERS) return msg('Servono almeno 2 giocatori');
    if (
      marathonPicker(
        m,
        room.players.map((p) => p.id),
      ) !== playerId
    )
      return msg('Non è il tuo turno di scegliere');
    if (!isGameId(gameId)) return msg('Gioco sconosciuto');
    const next = pickGame(m, gameId, marathonGames());
    if (typeof next === 'string') return next;
    const defs = getGame(gameId).options;
    const raw = options && typeof options === 'object' ? options : {};
    // Games with words default to the marathon's language.
    const rules = cleanOptions(defs, { ...defaultOptions(defs), ...(m.lang ? { lang: m.lang } : {}), ...raw });
    room.marathon = { ...m, picks: next.picks, options: [...m.options, rules] };
    this.hooks.changed(room);
    return null;
  }

  start(playerId: PlayerId): string | null {
    if (this.frozen) return UPDATING;
    const room = this.playerRoom.get(playerId);
    if (!room) return msg('Non sei in una stanza');
    if (room.status === 'playing') return msg('Partita già in corso');
    const m = room.marathon;
    if (m) {
      if (marathonOutcome(m)) {
        // Another marathon in the same room: back to the draft.
        room.resetMarathon();
        room.status = 'lobby';
        room.state = null;
        room.result = null;
        room.awarded = null;
        this.hooks.changed(room);
        return null;
      }
      const next = marathonNext(m);
      if (!next) return msg('Prima scegliete i giochi della maratona');
      // Both players drafted the queue: either one can go on.
      room.useGame(next, m.options[m.results.length] ?? {});
    } else if (room.status === 'finished') {
      // The rematch needs everyone: this only asks for it.
      return this.rematch(playerId, true);
    } else if (room.hostId !== playerId) {
      return msg("Solo l'host può avviare la partita");
    }
    return this.begin(room);
  }

  /**
   * After a game (not in marathons), `playerId` asks for the rematch
   * (`want`, untrusted) or takes the request back. Once every player in
   * the room has asked (the computer's seats don't need to), the room goes
   * back to the lobby, where the host can change the rules and start.
   */
  rematch(playerId: PlayerId, want: unknown): string | null {
    if (this.frozen) return UPDATING;
    const room = this.playerRoom.get(playerId);
    if (!room) return msg('Non sei in una stanza');
    if (room.status !== 'finished' || room.marathon) return msg('Nessuna partita finita');
    if (want !== true) {
      room.rematch.delete(playerId);
      this.hooks.changed(room);
      return null;
    }
    const error = this.unplayable(room);
    if (error) return error;
    room.rematch.add(playerId);
    if (room.players.every((p) => room.rematch.has(p.id))) this.interrupt(room);
    this.hooks.changed(room);
    return null;
  }

  /** Why the room's players can't start a game, or null. */
  private unplayable(room: Room): string | null {
    if (room.players.length < room.minPlayers) {
      // Every game starts with 2 players: a generic message for any other minimum.
      return room.minPlayers === 2 ? msg('Servono almeno 2 giocatori') : msg('Non ci sono abbastanza giocatori');
    }
    return room.game.checkPlayers?.(room.players.length) ?? null;
  }

  private begin(room: Room): string | null {
    const invalid = this.unplayable(room);
    if (invalid) return invalid;
    // Each rematch changes who starts.
    const ids = room.players.map((p) => p.id);
    const shift = room.round % ids.length;
    try {
      room.state = room.game.setup([...ids.slice(shift), ...ids.slice(0, shift)], room.options, room.hostId);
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
    room.rematch.clear();
    room.gone = [];
    this.settle(room);
    return null;
  }

  move(playerId: PlayerId, move: unknown): string | null {
    if (this.frozen) return UPDATING;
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
    if (p.reactedAt !== undefined && now - p.reactedAt < REACTION_COOLDOWN_MS - REACTION_SLACK_MS)
      return msg('Aspetta un attimo');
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
      if (room.marathon) this.marathonGameOver(room, room.marathon, list, seconds);
    }
    this.hooks.changed(room);
    this.arm(room);
  }

  /** Counts a finished game in the marathon, and pays the bonus when it's won. */
  private marathonGameOver(room: Room, m: RoomMarathon, list: Award[], seconds: number) {
    const points = { ...m.points };
    for (const a of list) points[a.playerId] = (points[a.playerId] ?? 0) + a.points;
    room.marathon = { ...m, ...recordMarathonGame(m, room.result!.winners), points, seconds: m.seconds + seconds };
    const outcome = marathonView(room.marathon);
    // Lightning games earn no bonus (0): nothing to save.
    if (outcome?.winner && outcome.bonus > 0) this.hooks.marathonWon?.(room, outcome.winner, outcome.bonus);
  }

  private arm(room: Room) {
    clearTimeout(room.deadline);
    room.deadline = undefined;
    const { deadline, expire } = room.game;
    if (room.status !== 'playing' || !deadline || !expire) return;
    const at = deadline(room.state);
    if (at === null) return;
    // A time limit passing isn't a move: it doesn't count as active time.
    room.deadline = setTimeout(
      () => {
        room.deadline = undefined;
        if (this.frozen || room.status !== 'playing' || !this.rooms.has(room.code)) return;
        const now = Date.now();
        if (room.game.realtime && this.idle(room, now)) return;
        room.state = expire(room.state, now);
        this.settle(room);
      },
      Math.max(0, at - Date.now(), room.resumeAt - Date.now()),
    );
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
    const away = room.players.some((p) => p.socketId === null);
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

  /** Back to the lobby, without a result: nobody gets points (the rotation goes on). */
  private interrupt(room: Room) {
    clearTimeout(room.deadline);
    room.deadline = undefined;
    room.status = 'lobby';
    room.state = null;
    room.result = null;
    room.awarded = null;
    room.paused = false;
    room.rematch.clear();
    room.gone = [];
  }

  /**
   * A tab connected again: it takes back its seat, even if the server hasn't
   * noticed yet that its old socket is gone. Other tabs take it with `join`.
   */
  connect(playerId: PlayerId, socketId: string, tab: string | null = null): Room | undefined {
    if (this.frozen) return undefined;
    const room = this.playerRoom.get(playerId);
    const p = room?.player(playerId);
    if (!room || !p || p.tab !== tab) return undefined;
    this.attach(room, p, socketId);
    this.hooks.changed(room);
    return room;
  }

  disconnect(playerId: PlayerId, socketId: string) {
    const room = this.playerRoom.get(playerId);
    const p = room?.player(playerId);
    if (this.frozen || !room || !p || p.socketId !== socketId) return;
    p.socketId = null;
    this.away(room, p);
    this.hooks.changed(room);
  }

  /** A game is on. A marathon under way counts too: leaving would wipe it out. */
  private underWay(room: Room) {
    const m = room.marathon;
    return room.status === 'playing' || (!!m && m.picks.length > 0 && !marathonOutcome(m));
  }

  /** The game a player can go back to: under way, with none of their tabs in it. */
  awayGame(playerId: PlayerId): AwayGame | null {
    const room = this.playerRoom.get(playerId);
    if (!room || room.player(playerId)?.socketId !== null || !this.underWay(room)) return null;
    return { code: room.code, gameId: room.status === 'playing' ? room.gameId : null };
  }

  /** A disconnected player keeps their seat for a while. */
  private away(room: Room, p: Player) {
    const busy = this.underWay(room);
    const delay = busy ? GRACE_PLAYING_MS : GRACE_MS;
    clearTimeout(p.timer);
    p.waiting = false;
    p.timer = setTimeout(() => {
      if (busy || room.players.some((x) => x.socketId !== null)) return this.removePlayer(room, p.id);
      p.waiting = true;
      p.timer = setTimeout(() => this.removePlayer(room, p.id), GRACE_EMPTY_MS - delay);
    }, delay);
  }

  private attach(room: Room, p: Player, socketId: string) {
    clearTimeout(p.timer);
    p.timer = undefined;
    p.waiting = false;
    const back = p.socketId === null;
    p.socketId = socketId;
    // Someone is here again: who is still away doesn't hold their seat for long.
    if (back) for (const other of room.players) if (other.waiting) this.away(room, other);
  }

  private addPlayer(
    room: Room,
    id: PlayerId,
    socketId: string,
    name: unknown,
    look: PlayerLook | null,
    tab: string | null,
  ) {
    room.players.push({ id, name: cleanName(name), ...(look ?? NO_LOOK), socketId, tab });
    this.playerRoom.set(id, room);
    // Who asked for the rematch asked to play with other players.
    room.rematch.clear();
    room.gone = room.gone.filter((g) => g.id !== id);
    const invite = room.invites.get(id);
    room.invites.delete(id);
    if (invite?.team && room.player(invite.from)) room.partners.push([invite.from, id]);
    this.seat(room);
    this.hooks.changed(room);
  }

  /** In team games, seats partners in the same team (before the game starts). */
  private seat(room: Room) {
    const pattern = room.game.teams?.(room.players.length, room.options);
    if (!pattern || room.status === 'playing') return;
    const order = seatTeams(
      room.players.map((p) => p.id),
      pattern,
      room.partners,
    );
    room.players = order.map((id) => room.player(id)!);
  }

  private removePlayer(room: Room, id: PlayerId) {
    const p = room.player(id);
    if (!p) return;
    clearTimeout(p.timer);
    room.players = room.players.filter((x) => x !== p);
    // Who is already out of the game (e.g. bankrupt) doesn't stop the others.
    const out = room.status === 'playing' && !!room.game.isOut?.(room.state, id);
    // The others stay on the result, with their name on the table; whoever
    // asked for the rematch asked to play with them.
    room.rematch.clear();
    // Only who played the game: someone who joined after it and left again isn't listed.
    if ((room.status === 'finished' || out) && !room.marathon && room.game.participants(room.state).includes(id)) {
      room.gone.push({ id, name: p.name, avatar: p.avatar, title: p.title, frame: p.frame });
    }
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
    if (room.status === 'playing' && !out) this.interrupt(room);
    if (room.marathon) {
      // A marathon is between two players: whoever joins starts a new one.
      room.resetMarathon();
      this.interrupt(room);
    }
    this.seat(room);
    this.hooks.changed(room);
  }

  private newCode() {
    let code: string;
    do {
      code = Array.from({ length: 4 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join('');
    } while (this.rooms.has(code));
    return code;
  }
}
