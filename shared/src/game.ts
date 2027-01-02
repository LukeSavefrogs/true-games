import type { Outcome } from './points';

export type PlayerId = string;

/** Who won: several players in team games, none on a draw. */
export interface GameResult {
  winners: PlayerId[];
  /** On a draw: who was already out of the game, and lost. */
  losers?: PlayerId[];
}

/** How the game ended for `player`. */
export function outcomeFor({ winners, losers }: GameResult, player: PlayerId): Outcome {
  if (winners.length === 0) return losers?.includes(player) ? 'loss' : 'draw';
  return winners.includes(player) ? 'win' : 'loss';
}

/** A step of how to play, with its icon. */
export interface OptionStep {
  icon: 'write' | 'draw' | 'copy' | 'reveal' | 'guess' | 'win';
  text: string;
}

export interface OptionChoice {
  value: string;
  label: string;
  /** With `steps`, the choices are cards that explain themselves (e.g. two ways to play) instead of a list. */
  tagline?: string;
  steps?: readonly OptionStep[];
}

/**
 * Rule variant the host can choose before the game: yes/no, one of
 * `choices` (then `default` is one of their values), or a free `text`.
 */
export interface GameOption {
  id: string;
  label: string;
  description?: string;
  default: boolean | string;
  choices?: readonly OptionChoice[];
  /** Written by the host (`default` is `''`). It is not saved with the results. */
  text?: OptionText;
  /**
   * Hides the variant when it doesn't apply to the other chosen values, or to
   * the number of players in the room (undefined outside online rooms).
   */
  shownIf?: (values: GameOptions, players?: number) => boolean;
}

export interface OptionText {
  max: number;
  /** The text as it is kept, from what the host wrote. */
  clean(raw: string): string;
  /** What the other players see in its place. */
  redact(text: string): string;
}

/** Values of the chosen variants, by id. */
export type GameOptions = Record<string, boolean | string>;

function validValue(o: GameOption, v: unknown): boolean {
  if (o.text) return typeof v === 'string';
  return o.choices ? o.choices.some((c) => c.value === v) : typeof v === 'boolean';
}

/** Default values of a game's variants. */
export function defaultOptions(defs: readonly GameOption[] = []): GameOptions {
  return Object.fromEntries(defs.map((o) => [o.id, o.default]));
}

/** Sanitizes variants from outside (untrusted): known ids and values only. */
export function cleanOptions(defs: readonly GameOption[] = [], raw: unknown): GameOptions {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return Object.fromEntries(
    defs.map((o) => {
      const value = validValue(o, src[o.id]) ? (src[o.id] as boolean | string) : o.default;
      return [o.id, o.text ? o.text.clean(String(value).slice(0, o.text.max)) : value];
    }),
  );
}

/** The variants without what the host wrote: how the other players see them. */
export function redactOptions(defs: readonly GameOption[] = [], values: GameOptions): GameOptions {
  const texts = defs.filter((o) => o.text && o.id in values);
  return { ...values, ...Object.fromEntries(texts.map((o) => [o.id, o.text!.redact(String(values[o.id]))])) };
}

/** The variants to save with the results: no free texts. */
export function savedOptions(defs: readonly GameOption[] = [], values: GameOptions): GameOptions {
  const texts = new Set(defs.filter((o) => o.text).map((o) => o.id));
  return Object.fromEntries(Object.entries(values).filter(([id]) => !texts.has(id)));
}

export type MoveCheck<M> = { ok: true; move: M } | { ok: false; error: string };

/**
 * Rules of a turn-based game. They are pure and shared: the server uses them
 * as the authority in online games, the client for local games.
 */
export interface TurnBasedGame<S, M> {
  id: string;
  minPlayers: number;
  maxPlayers: number;
  /** Rule variants the host can choose in the room. */
  options?: readonly GameOption[];
  /** Error if the game can't be played with this number of players. Without `options`, as with the default variants. */
  checkPlayers?(count: number, options?: GameOptions): string | null;
  /**
   * Team of each seat when `count` players play in teams (e.g. `[0, 1, 0, 1]`
   * for two couples), null when everyone plays for themselves. Without
   * `options`, as with the default variants.
   */
  teams?(count: number, options?: GameOptions): number[] | null;
  /**
   * `options` always holds a value for every declared variant; `host` is the
   * player who leads the room, for games where they have a role of their own.
   */
  setup(players: PlayerId[], options?: GameOptions, host?: PlayerId): S;
  /** The role of `host` in `setup` passes to another player during the game (e.g. the host left). */
  setHost?(state: S, host: PlayerId): S;
  currentPlayer(state: S): PlayerId | null;
  /** Validates a move from outside (untrusted). */
  checkMove(state: S, move: unknown, player: PlayerId): MoveCheck<M>;
  applyMove(state: S, move: M, player: PlayerId): S;
  result(state: S): GameResult | null;
  /** Games of NO_WINNER_GAMES with a mode that has one: whether these variants do. */
  hasWinner?(options: GameOptions): boolean;
  /** Points that everyone gets at the end, whatever the result and the time; null for the usual ones. */
  points?(state: S): number | null;
  /** Players taking part in the game (to award points). */
  participants(state: S): PlayerId[];
  /**
   * True once `player` has nothing left to play while the others go on (e.g.
   * eliminated), so they can leave without interrupting the game. It must work on the players'
   * view too.
   */
  isOut?(state: S, player: PlayerId): boolean;
  /**
   * Long games where players can resign or offer a draw from the room (see
   * `withEarlyEnd`). `resignEnds`: resigning now ends the game for everyone
   * instead of letting the others go on. It must work on the players' view too.
   */
  earlyEnd?: { resignEnds(state: S): boolean };
  /**
   * State visible to `viewer` (null = spectator): hides secret information,
   * such as the other players' hands or the deck.
   * If missing, everyone sees everything. The server sends each one only their view.
   */
  playerView?(state: S, viewer: PlayerId | null): unknown;
  /**
   * Live changes too frequent to send the whole room each time (e.g. a drawing
   * while it's made): what `move` changed, sent alone to everyone (so nothing
   * secret in it), and `follow` applies it to the view each one has. Null if
   * there is nothing to send, undefined to send the room as usual.
   */
  stream?(before: S, after: S, move: M): unknown;
  follow?(view: unknown, change: unknown): unknown;
  /**
   * Moves that only tell the others something (e.g. "preparing an offer"):
   * they don't count as playing, for the clock and for who lets the time pass.
   */
  isStatus?(move: M): boolean;
  /**
   * Time limit: when (ms since the epoch) the game moves on by itself,
   * null if nothing is pending. The server then calls `expire`.
   */
  deadline?(state: S): number | null;
  /** Applies the deadlines passed by `now` (e.g. a turn timed out). */
  expire?(state: S, now: number): S;
  /**
   * Real-time game (e.g. Air Hockey): moves arrive many times a second and
   * only steer the state, so the server applies them without sending it;
   * `deadline` and `expire` run the game and every tick sends it. The
   * server interrupts it after IDLE_SECONDS without moves.
   */
  realtime?: boolean;
  /**
   * Real time: the game stands still at `now` because a player is
   * disconnected (called at every tick instead of `expire`).
   */
  pause?(state: S, now: number): S;
}

/**
 * Seats the players for a team game: each pair in `partners` (e.g. friends
 * invited as teammates) ends up in the same team, where there is room. Who
 * isn't paired keeps their team if possible; within a team the order is kept.
 */
export function seatTeams(
  ids: PlayerId[],
  pattern: number[],
  partners: readonly (readonly [PlayerId, PlayerId])[],
): PlayerId[] {
  if (ids.length !== pattern.length) return ids;
  const teams = [...new Set(pattern)];
  const free = new Map(teams.map((t) => [t, pattern.filter((x) => x === t).length]));
  const teamOf = new Map<PlayerId, number>();
  const take = (id: PlayerId, team: number) => {
    teamOf.set(id, team);
    free.set(team, free.get(team)! - 1);
  };
  for (const [a, b] of partners) {
    if (a === b || !ids.includes(a) || !ids.includes(b) || teamOf.has(a) || teamOf.has(b)) continue;
    const current = pattern[ids.indexOf(a)];
    const team = [current, ...teams.filter((t) => t !== current)].find((t) => free.get(t)! >= 2);
    if (team === undefined) continue;
    take(a, team);
    take(b, team);
  }
  for (const id of ids) {
    if (teamOf.has(id)) continue;
    const current = pattern[ids.indexOf(id)];
    take(id, free.get(current)! > 0 ? current : teams.find((t) => free.get(t)! > 0)!);
  }
  const queues = new Map(teams.map((t) => [t, ids.filter((id) => teamOf.get(id) === t)]));
  return pattern.map((t) => queues.get(t)!.shift()!);
}
