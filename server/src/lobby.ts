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
  redactOptions,
  shuffle,
  champion,
  decide,
  drawn,
  stillIn,
  isTournamentSize,
  newBracket,
  readyMatches,
  TOURNAMENT_MAX_DRAWS,
  tournamentBonus,
  tournamentGames,
  type Bracket,
  type TournamentSize,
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
/** A tournament player who doesn't come to their match in this time loses it. */
const NO_SHOW_MS = 3 * 60_000;
/** Who has to move in a tournament match and doesn't for this long loses it: the others are waiting. */
const STALL_MS = 5 * 60_000;
/** After a draw in a tournament match, the next game starts by itself after this. */
const REPLAY_MS = 5_000;
/** A tournament room stays open this long after the final, to see the bracket. */
const TOURNAMENT_KEEP_MS = 30 * 60_000;
/** After a match, its winner is called to the next one after this, to see the result first. */
const NEXT_MATCH_MS = 6_000;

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

/** Who won, drew or lost, and the points for a game played for `seconds` (or `fixed`, the same for everyone). */
export function awards(
  result: GameResult,
  participants: PlayerId[],
  seconds: number,
  fixed: number | null = null,
): Award[] {
  return participants.map((playerId) => {
    const outcome: Outcome = result.winners.length === 0 ? 'draw' : result.winners.includes(playerId) ? 'win' : 'loss';
    return { playerId, outcome, points: fixed ?? pointsFor(outcome, seconds) };
  });
}

/** A marathon being played in a room, with the points its games gave. */
interface RoomMarathon extends Marathon {
  points: Record<PlayerId, number>;
  /** Language for games with words (e.g. Hangman). */
  lang: Lang | null;
  /** Active play time of its games so far: the bonus needs enough of it. */
  seconds: number;
  /** Rules of each game in `picks`, set by whoever picked it. */
  options: GameOptions[];
}

/** A player who entered a tournament. */
type Entrant = PlayerLook & { id: PlayerId; name: string };

/** A tournament held in a room, whose matches are played in rooms of their own. */
interface RoomTournament {
  size: TournamentSize;
  entrants: Entrant[];
  /** Null until the host starts it. */
  bracket: Bracket | null;
  /** Games played and their active time, by player: the bonus needs enough of it. */
  played: Record<PlayerId, { games: number; seconds: number }>;
  outcome: { winner: PlayerId; bonus: number } | null;
  /** Entrants who left or can't come back: they lose their next match without playing it. */
  quit?: PlayerId[];
}

/** The room of a tournament's match: where it is in the bracket. */
interface RoomMatch {
  tournament: string;
  round: number;
  index: number;
  rounds: number;
  draws: number;
  winner: PlayerId | null;
  forfeit: boolean;
}

/** Guests: no avatar or frame. */
const NO_LOOK: PlayerLook = { avatar: null, frame: null };

/**
 * Format of the saved rooms. Raise it when an update changes what is inside them in a way the new
 * rules can't read (e.g. a renamed game or card): the rooms of the old server are then dropped.
 * 2: English internal names. 3: Habanero without the phase of the High Flame.
 */
export const SNAPSHOT_VERSION = 3;

/**
 * A room saved when the server shuts down (e.g. a deploy), to be restored
 * by the next one. Plain JSON: game states are plain data.
 */
export interface RoomSnapshot {
  /** SNAPSHOT_VERSION of the server that saved it; missing before version 2. */
  version?: number;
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
  /** Missing in snapshots of older servers. */
  startedAt?: number | null;
  endedAt?: number | null;
  options: unknown;
  partners: [PlayerId, PlayerId][];
  marathon: RoomMarathon | null;
  /** Missing in snapshots of older servers. */
  tournament?: RoomTournament | null;
  match?: RoomMatch | null;
  /** Missing in snapshots of older servers. */
  lastMoves?: [PlayerId, number][];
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

/** Moves that break the rules logged for each room: a player can send the same one over and over. */
const MAX_LOGGED_MOVES = 10;

export class Room {
  players: Player[] = [];
  spectators = new Set<string>(); // socket id
  status: RoomStatus = 'lobby';
  state: unknown = null;
  result: GameResult | null = null;
  /** Points of the last finished game, by player. */
  awarded: Record<PlayerId, number> | null = null;
  round = 0;
  /** How many moves its rules failed on. */
  badMoves = 0;
  /** Active time of the current game, for points and play time. */
  clock = new GameClock();
  /** When the current game started and ended, for its length: it includes the time players were away. */
  startedAt: number | null = null;
  endedAt: number | null = null;
  /** Pending game deadline (e.g. a turn time limit). */
  deadline?: ReturnType<typeof setTimeout>;
  /** When the last move was played (real-time games stop when idle). */
  movedAt = 0;
  /** When the turn passed to who has to move now (also because the other's time ran out). */
  turnAt = 0;
  /** When each player last moved in the current game. */
  lastMoves = new Map<PlayerId, number>();
  /** Tournament matches: pending check that somebody is still playing. */
  stall?: ReturnType<typeof setTimeout>;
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
  /** Set in tournament rooms: once started, the players follow it as spectators. */
  tournament: RoomTournament | null = null;
  /** Set in the rooms of a tournament's matches. */
  match: RoomMatch | null = null;
  /** Pending start of a tournament match after a draw, or closing of a tournament room. */
  timer?: ReturnType<typeof setTimeout>;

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
    if (this.tournament) return this.tournament.size;
    return this.marathon || this.match ? MARATHON_PLAYERS : this.game.minPlayers;
  }

  get maxPlayers() {
    if (this.tournament) return this.tournament.size;
    return this.marathon || this.match ? MARATHON_PLAYERS : this.game.maxPlayers;
  }

  /** Switches the room to a marathon's next game, with the rules its picker chose. */
  useGame(gameId: GameId, options: GameOptions) {
    this.gameId = gameId;
    this.options = cleanOptions(this.game.options, options);
  }

  /** Another player becomes the host. What the old one wrote in the rules (e.g. secret words) is not for them. */
  passHost(id: PlayerId) {
    this.hostId = id;
    this.options = { ...this.options, ...defaultOptions(this.game.options?.filter((o) => o.text)) };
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

  /** How long the game on the table has lasted, until it ends. */
  get playedMs() {
    if (this.state === null || this.startedAt === null) return null;
    return Math.max(0, (this.endedAt ?? Date.now()) - this.startedAt);
  }

  snapshot(): RoomSnapshot {
    return {
      version: SNAPSHOT_VERSION,
      code: this.code,
      gameId: this.gameId,
      hostId: this.hostId,
      players: this.players.map(({ id, name, avatar, frame, tab }) => ({ id, name, avatar, frame, tab })),
      status: this.status,
      state: this.state,
      result: this.result,
      awarded: this.awarded,
      round: this.round,
      activeMs: this.clock.ms,
      startedAt: this.startedAt,
      endedAt: this.endedAt,
      options: this.options,
      partners: this.partners,
      marathon: this.marathon,
      tournament: this.tournament,
      match: this.match,
      lastMoves: [...this.lastMoves],
      rematch: [...this.rematch],
      gone: this.gone,
    };
  }

  /** Room view for a player (null = spectator). */
  view(viewer: PlayerId | null): RoomView {
    const { playerView, options } = this.game;
    return {
      code: this.code,
      gameId: this.gameId,
      hostId: this.hostId,
      players: this.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        frame: p.frame,
        connected: p.socketId !== null,
      })),
      minPlayers: this.minPlayers,
      maxPlayers: this.maxPlayers,
      spectators: this.spectators.size,
      status: this.status,
      // What the host writes in the rules (e.g. their own words) is not for the others.
      options: viewer === this.hostId ? this.options : redactOptions(options, this.options),
      state: this.state !== null && playerView ? playerView(this.state, viewer) : this.state,
      result: this.result,
      playedMs: this.playedMs,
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
      tournament: this.tournament && {
        size: this.tournament.size,
        entrants: this.tournament.entrants.map((p) => ({ ...p, connected: true })),
        bracket: this.tournament.bracket,
        outcome: this.tournament.outcome,
        quit: this.tournament.quit ?? [],
      },
      match: this.match && {
        tournament: this.match.tournament,
        round: this.match.round,
        rounds: this.match.rounds,
        draws: this.match.draws,
        winner: this.match.winner,
        forfeit: this.match.forfeit,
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
const UPDATING = msg('Server updating, try again shortly');

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };
const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const fail = <T>(error: string): Result<T> => ({ ok: false, error });

export function cleanName(name: unknown, fallback = 'Player') {
  const n = typeof name === 'string' ? name.trim().slice(0, 20) : '';
  return n || fallback;
}

interface LobbyHooks {
  /** The room state changed. */
  changed(room: Room): void;
  /** A live change of the game, too frequent to send the room (see `stream` in TurnBasedGame). */
  streamed?(room: Room, change: unknown): void;
  /** A game ended after `seconds` of active play. */
  finished(room: Room, awards: Award[], seconds: number): void;
  /** A marathon ended with a winner, who earns `bonus` points. */
  marathonWon?(room: Room, winner: PlayerId, bonus: number): void;
  /** A tournament ended: its winner (`name`) earns `bonus` points. */
  tournamentWon?(room: Room, winner: PlayerId, name: string, bonus: number): void;
  /** A tournament match is ready for `playerId` in `room`. */
  matchReady?(playerId: PlayerId, room: Room, tournament: Room): void;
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
      clearTimeout(room.timer);
      room.timer = undefined;
      clearTimeout(room.stall);
      room.stall = undefined;
      for (const p of room.players) {
        clearTimeout(p.timer);
        p.timer = undefined;
      }
    }
    return [...this.rooms.values()].map((room) => room.snapshot());
  }

  /**
   * Brings back a room saved by a previous server. Its players are away
   * until they reconnect, as after a disconnection. Refused for now (false)
   * if the code is already in use here, or one of its players is in a game here.
   * Throws if it can never be restored: saved in another format (see
   * SNAPSHOT_VERSION), or with something the rules no longer understand.
   * A player only waiting in another room (e.g. opened during the deploy)
   * leaves it: the game in progress comes first.
   */
  restore(s: RoomSnapshot, now = Date.now()): boolean {
    if (s.version !== SNAPSHOT_VERSION) throw new Error(`saved in format ${s.version ?? 1}, not ${SNAPSHOT_VERSION}`);
    if (!isGameId(s.gameId)) throw new Error(`unknown game ${s.gameId}`);
    // A started tournament has no players of its own: they play their matches in other rooms.
    const hub = s.tournament?.bracket && !s.tournament.outcome;
    if (this.frozen || (s.players.length === 0 && !hub) || this.rooms.has(s.code)) return false;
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
    room.tournament = s.tournament ?? null;
    room.match = s.match ?? null;
    room.lastMoves = new Map(s.lastMoves ?? []);
    room.rematch = new Set(s.rematch ?? []);
    room.gone = s.gone ?? [];
    this.tryOut(room);
    for (const p of s.players) this.leave(p.id);
    room.clock.resume(s.activeMs, now);
    room.startedAt = s.startedAt ?? null;
    room.endedAt = s.endedAt ?? null;
    room.movedAt = now;
    room.turnAt = now;
    room.resumeAt = now + RESUME_GRACE_MS;
    this.rooms.set(room.code, room);
    for (const p of room.players) {
      this.playerRoom.set(p.id, room);
      this.away(room, p);
    }
    this.contain(room, () => this.arm(room));
    this.watchStall(room);
    // Once its matches are restored too: a missing one is opened again.
    if (room.tournament?.bracket) setTimeout(() => this.launch(room), RESUME_GRACE_MS);
    if (room.match && !room.match.winner && room.status === 'finished') this.replay(room);
    return true;
  }

  /**
   * Does what comes next in a restored room by itself, without keeping it: a state the rules can't
   * read throws here, alone, and not later from a timer, when it would stop the server.
   */
  private tryOut(room: Room) {
    this.showAll(room);
    if (room.state === null) return;
    const { result, deadline, expire } = room.game;
    result(room.state);
    const at = room.status === 'playing' ? deadline?.(room.state) : null;
    if (at != null) expire?.(structuredClone(room.state), at);
  }

  /** What everyone sees, only to throw if the rules can't tell. */
  private showAll(room: Room) {
    for (const p of room.players) room.view(p.id);
    room.view(null);
  }

  /** Refuses to pull a player out of a game they are playing. */
  private busy(playerId: PlayerId, code?: string): string | null {
    const current = this.playerRoom.get(playerId);
    // A game whose tab is gone can be given up for another one.
    const seated = !!current?.player(playerId)?.socketId;
    return seated && current?.status === 'playing' && current.code !== code
      ? msg('Finish the game in progress first')
      : null;
  }

  /** The tournament under way that the player is still in. */
  private hubOf(playerId: PlayerId): Room | null {
    for (const room of this.rooms.values()) {
      if (room.tournament && stillIn(room.tournament, playerId)) return room;
    }
    return null;
  }

  /** Refuses another game to who is still in a tournament: their next match would pull them out of it. */
  private competing(playerId: PlayerId): string | null {
    return this.hubOf(playerId) ? msg("You're still in a tournament") : null;
  }

  /** Whether `giveUp` would lose the player something. */
  atStake(playerId: PlayerId): boolean {
    const room = this.playerRoom.get(playerId);
    const t = this.hubOf(playerId)?.tournament;
    return (!!room && this.underWay(room)) || !!t;
  }

  /** The player can't come back (e.g. a guest who logged in): frees their seat, and forfeits their tournament. */
  giveUp(playerId: PlayerId) {
    this.leave(playerId);
    const t = this.hubOf(playerId)?.tournament;
    if (t) t.quit = [...(t.quit ?? []), playerId];
  }

  /**
   * With `marathon` (`{ length, lang? }`, untrusted), a marathon room: `gameId`
   * is ignored. With `tournament` (`{ size }`, untrusted), a tournament room.
   */
  create(
    playerId: PlayerId,
    socketId: string,
    name: unknown,
    look: PlayerLook | null,
    gameId: unknown,
    marathon?: unknown,
    tab: string | null = null,
    tournament?: unknown,
  ): Result<Room> {
    const m = marathon && typeof marathon === 'object' ? (marathon as { length?: unknown; lang?: unknown }) : null;
    if (m) {
      if (!isMarathonLength(m.length)) return fail(msg('Invalid marathon'));
      gameId = marathonGames()[0];
    }
    const size = tournament && typeof tournament === 'object' ? (tournament as { size?: unknown }).size : undefined;
    if (tournament !== undefined && tournament !== null) {
      if (!isTournamentSize(size)) return fail(msg('Invalid tournament'));
      if (!tournamentGames().includes(gameId as GameId)) gameId = tournamentGames()[0];
    }
    if (!isGameId(gameId)) return fail(msg('Unknown game'));
    if (this.frozen) return fail(UPDATING);
    const busy = this.busy(playerId) ?? this.competing(playerId);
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
    if (isTournamentSize(size)) room.tournament = { size, entrants: [], bracket: null, played: {}, outcome: null };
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
    if (typeof code !== 'string') return fail(msg('Invalid code'));
    const room = this.rooms.get(code.trim().toUpperCase());
    if (!room) return fail(msg('Room not found'));
    if (this.frozen) return fail(UPDATING);

    const existing = room.player(playerId);
    if (existing) {
      existing.name = cleanName(name, existing.name);
      Object.assign(existing, look ?? NO_LOOK);
      existing.tab = tab;
      this.attach(room, existing, socketId);
      this.changed(room);
      this.beginMatch(room);
      return ok(room);
    }
    if (room.tournament?.bracket) {
      // Once started, who entered follows the bracket from here; nobody else can enter.
      if (!room.tournament.entrants.some((p) => p.id === playerId))
        return fail(msg('The tournament has already started'));
      this.unwatch(socketId);
      room.spectators.add(socketId);
      this.spectatorRoom.set(socketId, room);
      this.changed(room);
      return ok(room);
    }
    if (room.match) return fail(msg('This match is between two other players'));
    if (room.status === 'playing') return fail(msg('Game already in progress'));
    if (room.players.length >= room.maxPlayers) return fail(msg('The room is full'));
    const busy = this.busy(playerId, room.code) ?? this.competing(playerId);
    if (busy) return fail(busy);

    this.leave(playerId);
    this.addPlayer(room, playerId, socketId, name, look, tab);
    return ok(room);
  }

  /** Changes how a player looks in their room and in the tournaments they entered. */
  setLook(playerId: PlayerId, look: Partial<PlayerLook>) {
    for (const room of this.rooms.values()) {
      const shown = [room.player(playerId), room.tournament?.entrants.find((p) => p.id === playerId)];
      const seen = shown.filter((p) => p !== undefined);
      if (seen.length === 0) continue;
      for (const p of seen) Object.assign(p, look);
      this.changed(room);
    }
  }

  watch(socketId: string, code: unknown): Result<Room> {
    if (typeof code !== 'string') return fail(msg('Invalid code'));
    const room = this.rooms.get(code.trim().toUpperCase());
    if (!room) return fail(msg('Room not found'));
    this.unwatch(socketId);
    room.spectators.add(socketId);
    this.spectatorRoom.set(socketId, room);
    this.changed(room);
    return ok(room);
  }

  unwatch(socketId: string) {
    const room = this.spectatorRoom.get(socketId);
    if (!room) return;
    room.spectators.delete(socketId);
    this.spectatorRoom.delete(socketId);
    this.changed(room);
  }

  /**
   * With `tab`, only if that tab holds the seat: the player's other tabs and
   * devices, open on other pages, don't take them out of their room. With
   * the room's `code` (untrusted) they leave it on purpose, from any tab: the
   * only way out of a tournament match, since it means losing it.
   */
  leave(playerId: PlayerId, tab?: string | null, code?: unknown) {
    if (this.frozen) return;
    const room = this.playerRoom.get(playerId);
    if (!room) return;
    const undecided = !!room.match && !room.match.winner;
    if (tab !== undefined && room.code !== code && (undecided || room.player(playerId)?.tab !== tab)) return;
    this.removePlayer(room, playerId);
  }

  /** Leaves a started tournament on purpose, from its bracket: their match, or the next one, is lost. */
  withdraw(playerId: PlayerId, code: unknown): string | null {
    if (this.frozen) return UPDATING;
    const hub = typeof code === 'string' ? this.rooms.get(code) : undefined;
    const t = hub?.tournament;
    // Out already: nothing to lose.
    if (!t || !stillIn(t, playerId)) return null;
    const room = this.playerRoom.get(playerId);
    t.quit = [...(t.quit ?? []), playerId];
    if (room?.match?.tournament === hub.code) this.removePlayer(room, playerId);
    this.changed(hub);
    return null;
  }

  /**
   * `from` invites `to` into their room; with `team` (games in couples) they
   * will play as partners. Whether they are friends is checked by the caller.
   */
  invite(from: PlayerId, to: PlayerId, team = false): Result<Room> {
    if (this.frozen) return fail(UPDATING);
    const room = this.playerRoom.get(from);
    if (!room) return fail(msg("You're not in a room"));
    if (room.status === 'playing') return fail(msg('Game already in progress'));
    if (room.match) return fail(msg('This match is between two other players'));
    if (room.player(to)) return fail(msg('Already in the room'));
    if (room.players.length >= room.maxPlayers) return fail(msg('The room is full'));
    room.invites.set(to, {
      from,
      team: team && !room.marathon && !room.tournament && !!room.game.teams?.(room.game.maxPlayers, room.options),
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
    if (!room) return msg("You're not in a room");
    if (room.hostId !== playerId) return msg('Only the host can change the rules');
    if (room.status === 'playing') return msg('Game in progress');
    if (room.marathon) return msg('In a marathon, the rules are chosen together with the game');
    if (room.match) return msg('The rules were chosen by whoever created the tournament');
    room.options = cleanOptions(room.game.options, raw);
    // The variants can turn the teams on or off (e.g. Domino in 4).
    this.seat(room);
    this.changed(room);
    return null;
  }

  /**
   * The host hands the role over to `to` (untrusted), another player in the
   * room. Not where it means nothing: marathons and tournament matches.
   */
  setHost(playerId: PlayerId, to: unknown): string | null {
    if (this.frozen) return UPDATING;
    const room = this.playerRoom.get(playerId);
    if (!room) return msg("You're not in a room");
    if (room.hostId !== playerId) return msg('Only the host can choose a new host');
    if (room.status === 'playing') return msg('Game in progress');
    if (room.marathon || room.match) return msg('This room has no host');
    const heir = room.players.find((p) => p.id === to);
    if (!heir) return msg('This player is no longer in the room');
    if (!heir.socketId) return msg('This player is disconnected');
    room.passHost(heir.id);
    this.changed(room);
    return null;
  }

  /**
   * In a marathon room, the drafting player adds `gameId` to the queue, with
   * its rules (`options`, untrusted): the standard ones where missing.
   */
  pick(playerId: PlayerId, gameId: unknown, options?: unknown): string | null {
    if (this.frozen) return UPDATING;
    const room = this.playerRoom.get(playerId);
    if (!room) return msg("You're not in a room");
    const m = room.marathon;
    if (!m) return msg("This isn't a marathon");
    if (room.players.length < MARATHON_PLAYERS) return msg('At least 2 players are needed');
    if (
      marathonPicker(
        m,
        room.players.map((p) => p.id),
      ) !== playerId
    )
      return msg("It's not your turn to pick");
    if (!isGameId(gameId)) return msg('Unknown game');
    const next = pickGame(m, gameId, marathonGames());
    if (typeof next === 'string') return next;
    const defs = getGame(gameId).options;
    const raw = options && typeof options === 'object' ? options : {};
    // Games with words default to the marathon's language.
    const rules = cleanOptions(defs, { ...defaultOptions(defs), ...(m.lang ? { lang: m.lang } : {}), ...raw });
    room.marathon = { ...m, picks: next.picks, options: [...m.options, rules] };
    this.changed(room);
    return null;
  }

  start(playerId: PlayerId): string | null {
    if (this.frozen) return UPDATING;
    const room = this.playerRoom.get(playerId);
    if (!room) return msg("You're not in a room");
    if (room.status === 'playing') return msg('Game already in progress');
    if (room.tournament) return this.startTournament(room, playerId);
    if (room.match) return msg('The match starts by itself when you are both here');
    const m = room.marathon;
    if (m) {
      if (marathonOutcome(m)) {
        // Another marathon in the same room: back to the draft.
        room.resetMarathon();
        room.status = 'lobby';
        room.state = null;
        room.result = null;
        room.awarded = null;
        this.changed(room);
        return null;
      }
      const next = marathonNext(m);
      if (!next) return msg("Pick the marathon's games first");
      // Both players drafted the queue: either one can go on.
      room.useGame(next, m.options[m.results.length] ?? {});
    } else if (room.status === 'finished') {
      // The rematch needs everyone: this only asks for it.
      return this.rematch(playerId, true);
    } else if (room.hostId !== playerId) {
      return msg('Only the host can start the game');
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
    if (!room) return msg("You're not in a room");
    if (room.status !== 'finished' || room.marathon || room.match) return msg('No finished game');
    if (want !== true) {
      room.rematch.delete(playerId);
      this.changed(room);
      return null;
    }
    // Back in the lobby the host can still pick a mode for the players left.
    const error = this.unplayable(room, undefined);
    if (error) return error;
    room.rematch.add(playerId);
    if (room.players.every((p) => room.rematch.has(p.id))) this.interrupt(room);
    this.changed(room);
    return null;
  }

  /** Why the room's players can't start a game with `options` (undefined: with any), or null. */
  private unplayable(room: Room, options: GameOptions | undefined): string | null {
    if (room.players.length < room.minPlayers) {
      // Every game starts with 2 players: a generic message for any other minimum.
      return room.minPlayers === 2 ? msg('At least 2 players are needed') : msg('Not enough players');
    }
    return this.attempt(room, () => room.game.checkPlayers?.(room.players.length, options) ?? null, null);
  }

  private begin(room: Room): string | null {
    const invalid = this.unplayable(room, room.options);
    if (invalid) return invalid;
    // Each rematch changes who starts.
    const ids = room.players.map((p) => p.id);
    const shift = room.round % ids.length;
    try {
      room.state = room.game.setup([...ids.slice(shift), ...ids.slice(0, shift)], room.options, room.hostId);
    } catch (e) {
      // A tournament match can't wait for someone to change the rules.
      if (room.match) {
        this.contain(room, () => {
          throw e;
        });
        return null;
      }
      // The rules can refuse to start (e.g. a disallowed number of players).
      return e instanceof Error ? e.message : msg('Unable to start the game');
    }
    room.round++;
    room.clock.start();
    room.movedAt = Date.now();
    room.turnAt = room.movedAt;
    room.startedAt = room.movedAt;
    room.endedAt = null;
    room.lastMoves.clear();
    room.paused = false;
    room.status = 'playing';
    room.result = null;
    room.awarded = null;
    room.rematch.clear();
    room.gone = [];
    this.contain(room, () => this.settle(room));
    this.watchStall(room);
    return null;
  }

  move(playerId: PlayerId, move: unknown): string | null {
    if (this.frozen) return UPDATING;
    const room = this.playerRoom.get(playerId);
    if (!room || room.status !== 'playing') return msg('No game in progress');
    const before = room.state;
    const invalid = { ok: false as const, error: msg('Invalid move') };
    // A move the rules fail on is refused: the game goes on from where it was.
    const check = this.attempt(
      room,
      () => {
        const checked = room.game.checkMove(before, move, playerId);
        if (!checked.ok) return checked;
        const state = room.game.applyMove(before, checked.move, playerId);
        return { ...checked, state, isStatus: !!room.game.isStatus?.(checked.move) };
      },
      invalid,
      room.badMoves >= MAX_LOGGED_MOVES,
    );
    if (check === invalid) room.badMoves++;
    if (!check.ok) return check.error;
    room.state = check.state;
    if (!check.isStatus) {
      room.clock.tick();
      room.movedAt = Date.now();
      room.turnAt = room.movedAt;
      room.lastMoves.set(playerId, room.movedAt);
    }
    this.contain(room, () => {
      // Live changes go alone, not with the whole room.
      const change = room.game.stream?.(before, room.state, check.move);
      if (change !== undefined) {
        if (change !== null) this.hooks.streamed?.(room, change);
        return;
      }
      // Real time: the next tick sends the move along with the rest.
      if (room.game.realtime && !room.game.result(room.state)) return;
      this.settle(room);
    });
    return null;
  }

  react(playerId: PlayerId, reaction: unknown, now = Date.now()): string | null {
    const room = this.playerRoom.get(playerId);
    const p = room?.player(playerId);
    if (!room || !p) return msg("You're not in a room");
    if (!isReaction(reaction)) return msg('Invalid reaction');
    if (p.reactedAt !== undefined && now - p.reactedAt < REACTION_COOLDOWN_MS - REACTION_SLACK_MS)
      return msg('Wait a moment');
    p.reactedAt = now;
    this.hooks.reacted(room, playerId, reaction);
    return null;
  }

  /** After the state changed: ends the game if it's over, then arms its deadline. */
  private settle(room: Room) {
    room.result = room.game.result(room.state);
    if (room.result) {
      room.status = 'finished';
      room.endedAt = Date.now();
      const seconds = room.clock.seconds;
      const list = awards(room.result, room.game.participants(room.state), seconds, room.game.points?.(room.state));
      room.awarded = Object.fromEntries(list.map((a) => [a.playerId, a.points]));
      // A result that can't be shown fails before its points are saved.
      this.showAll(room);
      this.hooks.finished(room, list, seconds);
      if (room.marathon) this.marathonGameOver(room, room.marathon, list, seconds);
      if (room.match) this.matchGameOver(room, room.match, list, seconds);
    }
    this.changed(room);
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

  /** In a tournament room, the host picks the game, before the start: its rules go back to the standard ones. */
  setTournamentGame(playerId: PlayerId, gameId: unknown): string | null {
    if (this.frozen) return UPDATING;
    const room = this.playerRoom.get(playerId);
    if (!room?.tournament) return msg('This is not a tournament');
    if (room.hostId !== playerId) return msg('Only the host can choose the game');
    if (room.tournament.bracket) return msg('The tournament has already started');
    if (!isGameId(gameId) || !tournamentGames().includes(gameId)) return msg("This game can't be picked");
    room.useGame(gameId, defaultOptions(getGame(gameId).options));
    this.changed(room);
    return null;
  }

  /** A tournament match starts as soon as both players are here. */
  private beginMatch(room: Room) {
    if (room.match && !room.match.winner && room.status === 'lobby' && this.allHere(room)) this.begin(room);
  }

  private allHere(room: Room) {
    return room.players.length >= room.minPlayers && room.players.every((p) => p.socketId !== null);
  }

  /**
   * The host starts the tournament once it's full: the players, in random
   * order, make the bracket, and leave the room to play their matches. They
   * follow the bracket from here as spectators.
   */
  private startTournament(room: Room, playerId: PlayerId): string | null {
    const t = room.tournament!;
    if (t.bracket) return msg('The tournament has already started');
    if (room.hostId !== playerId) return msg('Only the host can start the tournament');
    if (room.players.length < t.size) return msg("The tournament isn't full yet");
    const players = shuffle(room.players);
    t.entrants = players.map(({ id, name, avatar, frame }) => ({ id, name, avatar, frame }));
    t.bracket = newBracket(players.map((p) => p.id));
    room.players = [];
    room.status = 'playing';
    for (const p of players) {
      clearTimeout(p.timer);
      this.playerRoom.delete(p.id);
      if (p.socketId) {
        room.spectators.add(p.socketId);
        this.spectatorRoom.set(p.socketId, room);
      }
    }
    // They hear that it started before losing their seat: it isn't over for them.
    this.changed(room);
    for (const p of players) this.hooks.left?.(p.id);
    this.launch(room);
    this.changed(room);
    return null;
  }

  /**
   * Opens a room for each match whose players are both known, and calls them
   * in. A match whose room is gone (e.g. not restored after an update) gets a new one.
   */
  private launch(hub: Room) {
    const t = hub.tournament;
    if (this.frozen || this.rooms.get(hub.code) !== hub || !t?.bracket || t.outcome) return;
    for (const { round, index, match } of readyMatches(t.bracket)) {
      if (match.code !== null && this.rooms.get(match.code)?.match?.tournament === hub.code) continue;
      const pair = [match.a!, match.b!];
      // Who quit loses without a room; the other matches follow right after.
      const quitter = pair.find((id) => t.quit?.includes(id));
      if (quitter) return this.advance(hub, round, index, pair.find((id) => id !== quitter)!, true);
      const room = new Room(this.newCode(), hub.gameId, pair[0]);
      room.options = { ...hub.options };
      room.match = {
        tournament: hub.code,
        round,
        index,
        rounds: t.bracket!.length,
        draws: 0,
        winner: null,
        forfeit: false,
      };
      t.bracket = t.bracket!.map((r, ri) =>
        r.map((m, mi) => (ri === round && mi === index ? { ...m, code: room.code } : m)),
      );
      this.rooms.set(room.code, room);
      for (const id of pair) {
        // Out of the previous match's room (or any other), into this one: they come with the link.
        this.leave(id);
        const e = t.entrants.find((x) => x.id === id)!;
        const p: Player = { ...e, socketId: null, tab: null };
        room.players.push(p);
        this.playerRoom.set(id, room);
        this.away(room, p);
      }
      this.changed(room);
      for (const id of pair) this.hooks.matchReady?.(id, room, hub);
    }
  }

  /** Counts a finished game of a tournament match: a winner moves on, a draw is played again. */
  private matchGameOver(room: Room, m: RoomMatch, list: Award[], seconds: number) {
    const hub = this.rooms.get(m.tournament);
    const t = hub?.tournament;
    if (!hub || !t?.bracket) return;
    for (const a of list) {
      const p = t.played[a.playerId] ?? { games: 0, seconds: 0 };
      t.played[a.playerId] = { games: p.games + 1, seconds: p.seconds + seconds };
    }
    const winners = room.result!.winners.filter((id) => room.player(id) && !/^cpu\d+$/.test(id));
    if (winners.length === 1) return this.matchWon(room, m, winners[0]);
    t.bracket = drawn(t.bracket, m.round, m.index);
    m.draws++;
    if (m.draws >= TOURNAMENT_MAX_DRAWS) {
      // Too many draws: decided by lot.
      const pair = room.players.map((p) => p.id);
      return this.matchWon(room, m, pair[randomInt(pair.length)]);
    }
    this.replay(room);
    this.changed(hub);
  }

  /** After a draw, the next game of a tournament match starts by itself. */
  private replay(room: Room) {
    clearTimeout(room.timer);
    room.timer = setTimeout(() => {
      room.timer = undefined;
      if (this.frozen || !this.rooms.has(room.code) || room.status !== 'finished' || room.match?.winner) return;
      this.begin(room);
    }, REPLAY_MS);
  }

  /** `winner` won the match in `room` (`forfeit`: without a game): the bracket moves on. */
  private matchWon(room: Room, m: RoomMatch, winner: PlayerId, forfeit = false) {
    m.winner = winner;
    m.forfeit = forfeit;
    clearTimeout(room.timer);
    room.timer = undefined;
    const hub = this.rooms.get(m.tournament);
    if (hub) this.advance(hub, m.round, m.index, winner, forfeit);
  }

  /** Moves the bracket on, with match `index` of `round` won by `winner`. */
  private advance(hub: Room, round: number, index: number, winner: PlayerId, forfeit: boolean) {
    const t = hub.tournament;
    if (!t?.bracket) return;
    t.bracket = decide(t.bracket, round, index, winner, forfeit);
    const w = champion(t.bracket);
    if (w) {
      const played = t.played[w] ?? { games: 0, seconds: 0 };
      // Both finalists may have left: one still wins, but for nothing.
      const bonus = t.quit?.includes(w) ? 0 : tournamentBonus(t.size, played.games, played.seconds);
      t.outcome = { winner: w, bonus };
      hub.status = 'finished';
      const name = t.entrants.find((p) => p.id === w)?.name ?? 'Player';
      if (t.outcome.bonus > 0) this.hooks.tournamentWon?.(hub, w, name, t.outcome.bonus);
      // Kept for a while, to look at the bracket.
      hub.timer = setTimeout(() => this.closeTournament(hub), TOURNAMENT_KEEP_MS);
    } else {
      // A moment to see the result before being called to the next match.
      setTimeout(() => this.launch(hub), forfeit ? 0 : NEXT_MATCH_MS);
    }
    this.changed(hub);
  }

  private closeTournament(hub: Room) {
    if (this.frozen || this.rooms.get(hub.code) !== hub || hub.players.length > 0) return;
    this.rooms.delete(hub.code);
    for (const s of hub.spectators) this.spectatorRoom.delete(s);
    this.hooks.closed(hub);
  }

  /** Runs `step`, where the rules of a game may fail: it is logged, and gives `fallback`. */
  private attempt<T>(room: Room, step: () => T, fallback: T, quiet = false): T {
    try {
      return step();
    } catch (e) {
      if (!quiet) console.error(`${room.gameId} failed in room ${room.code}`, e);
      return fallback;
    }
  }

  /**
   * Runs `step` of the game in `room`: if the rules fail, only this game ends, without a result,
   * instead of the server for everyone. A tournament match can't wait: it's decided by lot.
   */
  private contain(room: Room, step: () => void) {
    if (this.attempt(room, () => (step(), true), false)) return;
    // A started tournament has no game of its own to end.
    if (room.tournament) return;
    this.interrupt(room);
    const m = room.match;
    if (m && !m.winner && room.players.length > 0)
      this.matchWon(room, m, room.players[randomInt(room.players.length)].id);
    this.attempt(room, () => this.hooks.changed(room), undefined);
  }

  /** The room changed: tells everyone in it. */
  private changed(room: Room) {
    this.contain(room, () => this.hooks.changed(room));
  }

  private arm(room: Room) {
    clearTimeout(room.deadline);
    room.deadline = undefined;
    const { deadline, expire } = room.game;
    // A started tournament has no game of its own.
    if (room.status !== 'playing' || room.state === null || !deadline || !expire) return;
    const at = deadline(room.state);
    if (at === null) return;
    // A time limit passing isn't a move: it doesn't count as active time.
    room.deadline = setTimeout(
      () => {
        room.deadline = undefined;
        if (this.frozen || room.status !== 'playing' || !this.rooms.has(room.code)) return;
        this.contain(room, () => {
          const now = Date.now();
          if (room.game.realtime && this.idle(room, now)) return;
          const turn = room.game.currentPlayer(room.state);
          room.state = expire(room.state, now);
          if (room.game.currentPlayer(room.state) !== turn) room.turnAt = now;
          this.settle(room);
        });
      },
      Math.max(0, at - Date.now(), room.resumeAt - Date.now()),
    );
  }

  /**
   * Real time: interrupts a game nobody plays any more, and holds it still
   * while a player is disconnected. True when the tick is over.
   */
  private idle(room: Room, now: number): boolean {
    // Tournament matches go on until `watchStall` decides them.
    if (!room.match && now - room.movedAt > IDLE_SECONDS * 1000) {
      this.interrupt(room);
      this.changed(room);
      return true;
    }
    const away = room.players.some((p) => p.socketId === null);
    if (!away || !room.game.pause) {
      room.paused = false;
      return false;
    }
    room.state = room.game.pause(room.state, now);
    // Sent once when it stops, then quiet until the player is back.
    if (!room.paused) this.changed(room);
    room.paused = true;
    this.arm(room);
    return true;
  }

  /** In a tournament match, whoever has to move and doesn't for STALL_MS loses it. */
  private watchStall(room: Room) {
    clearTimeout(room.stall);
    room.stall = undefined;
    if (!room.match || room.match.winner || room.status !== 'playing') return;
    // With time limits the turn can go back and forth with nobody there: that ends too, only later.
    const at = Math.min(room.turnAt + STALL_MS, room.movedAt + 2 * STALL_MS);
    room.stall = setTimeout(
      () => {
        room.stall = undefined;
        const m = room.match;
        if (this.frozen || !m || m.winner || room.status !== 'playing' || !this.rooms.has(room.code)) return;
        if (Date.now() < Math.min(room.turnAt + STALL_MS, room.movedAt + 2 * STALL_MS)) return this.watchStall(room);
        const idle = this.idler(room);
        const winner = room.players.find((p) => p.id !== idle);
        if (!winner) return;
        this.interrupt(room);
        this.matchWon(room, m, winner.id, true);
        this.changed(room);
      },
      Math.max(0, at - Date.now()),
    );
  }

  /** Who is holding up a match: whose turn it is or, if they move together, who is away or moved last longer ago. */
  private idler(room: Room): PlayerId {
    const turn = this.attempt(room, () => room.game.currentPlayer(room.state), null);
    if (turn !== null && room.player(turn)) return turn;
    const last = (p: Player) => (p.socketId === null ? -1 : (room.lastMoves.get(p.id) ?? 0));
    return shuffle(room.players).sort((a, b) => last(a) - last(b))[0].id;
  }

  /** Back to the lobby, without a result: nobody gets points (the rotation goes on). */
  private interrupt(room: Room) {
    clearTimeout(room.deadline);
    room.deadline = undefined;
    if (room.match) {
      clearTimeout(room.timer);
      room.timer = undefined;
    }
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
    this.changed(room);
    // Also from another page: the match doesn't wait for them to come back to it.
    this.beginMatch(room);
    return room;
  }

  disconnect(playerId: PlayerId, socketId: string) {
    const room = this.playerRoom.get(playerId);
    const p = room?.player(playerId);
    if (this.frozen || !room || !p || p.socketId !== socketId) return;
    p.socketId = null;
    this.away(room, p);
    this.leadGame(room);
    this.changed(room);
  }

  /** A game is on. A marathon under way counts too: leaving would wipe it out. */
  private underWay(room: Room) {
    const m = room.marathon;
    return (
      room.status === 'playing' ||
      (!!m && m.picks.length > 0 && !marathonOutcome(m)) ||
      // A tournament match waiting for its players, or to be played again after a draw.
      (!!room.match && !room.match.winner)
    );
  }

  /**
   * The game a player can go back to: under way, with none of their tabs in it. Between two matches
   * of a tournament, its bracket.
   */
  awayGame(playerId: PlayerId): AwayGame | null {
    const room = this.playerRoom.get(playerId);
    if (!room || !this.underWay(room)) {
      const hub = this.hubOf(playerId);
      return hub && { code: hub.code, gameId: hub.gameId, tournament: true };
    }
    if (room.player(playerId)?.socketId !== null) return null;
    return { code: room.code, gameId: room.status === 'playing' ? room.gameId : null };
  }

  /** A disconnected player keeps their seat for a while. */
  private away(room: Room, p: Player) {
    const busy = this.underWay(room);
    // A tournament match waiting for its players: a shorter wait.
    const delay = busy ? (room.match && room.status === 'lobby' ? NO_SHOW_MS : GRACE_PLAYING_MS) : GRACE_MS;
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
    this.leadGame(room);
  }

  /**
   * What only the host does during a game (e.g. turning the pages in DrawPass)
   * passes to someone connected while they are away, and comes back with them.
   */
  private leadGame(room: Room) {
    if (room.status !== 'playing' || room.state === null || !room.game.setHost) return;
    const here = room.players.filter((p) => p.socketId !== null);
    const leader = here.find((p) => p.id === room.hostId) ?? here.at(0);
    if (leader) room.state = this.attempt(room, () => room.game.setHost!(room.state, leader.id), room.state);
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
    this.changed(room);
  }

  /** In team games, seats partners in the same team (before the game starts). */
  private seat(room: Room) {
    const pattern = this.attempt(room, () => room.game.teams?.(room.players.length, room.options), undefined);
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
    const out = room.status === 'playing' && this.attempt(room, () => !!room.game.isOut?.(room.state, id), false);
    // The others stay on the result, with their name on the table; whoever
    // asked for the rematch asked to play with them.
    room.rematch.clear();
    // Only who played the game: someone who joined after it and left again isn't listed.
    const played = () => room.game.participants(room.state).includes(id);
    if ((room.status === 'finished' || out) && !room.marathon && this.attempt(room, played, false)) {
      room.gone.push({ id, name: p.name, avatar: p.avatar, frame: p.frame });
    }
    room.partners = room.partners.filter((pair) => !pair.includes(id));
    this.playerRoom.delete(id);
    this.hooks.left?.(id);
    if (room.players.length === 0) {
      clearTimeout(room.deadline);
      clearTimeout(room.timer);
      clearTimeout(room.stall);
      this.rooms.delete(room.code);
      for (const s of room.spectators) this.spectatorRoom.delete(s);
      this.hooks.closed(room);
      return;
    }
    if (room.hostId === id) room.passHost(room.players[0].id);
    if (room.status === 'playing' && !out) this.interrupt(room);
    if (room.match && !room.match.winner) {
      // Who leaves a tournament match before it's decided loses it.
      this.interrupt(room);
      this.matchWon(room, room.match, room.players[0].id, true);
    }
    if (room.marathon) {
      // A marathon is between two players: whoever joins starts a new one.
      room.resetMarathon();
      this.interrupt(room);
    }
    this.leadGame(room);
    this.seat(room);
    this.changed(room);
  }

  private newCode() {
    let code: string;
    do {
      code = Array.from({ length: 4 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join('');
    } while (this.rooms.has(code));
    return code;
  }
}
