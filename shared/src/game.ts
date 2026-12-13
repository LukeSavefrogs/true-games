export type PlayerId = string;

/** Who won: several players in team games, none on a draw. */
export interface GameResult {
  winners: PlayerId[];
}

/** Readable list of names: "A", "A e B", "A, B e C". */
export function joinNames(names: string[]): string {
  return names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;
}

export interface OptionChoice {
  value: string;
  label: string;
}

/**
 * Rule variant the host can choose before the game: yes/no, or one of
 * `choices` (then `default` is one of their values).
 */
export interface GameOption {
  id: string;
  label: string;
  description?: string;
  default: boolean | string;
  choices?: readonly OptionChoice[];
  /** Hides the variant when it doesn't apply to the other chosen values. */
  shownIf?: (values: GameOptions) => boolean;
}

/** Values of the chosen variants, by id. */
export type GameOptions = Record<string, boolean | string>;

function validValue(o: GameOption, v: unknown): boolean {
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
    defs.map((o) => [o.id, validValue(o, src[o.id]) ? (src[o.id] as boolean | string) : o.default]),
  );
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
  /** Error if the game can't be played with this number of players. */
  checkPlayers?(count: number): string | null;
  /** `options` always holds a value for every declared variant. */
  setup(players: PlayerId[], options?: GameOptions): S;
  currentPlayer(state: S): PlayerId | null;
  /** Validates a move from outside (untrusted). */
  checkMove(state: S, move: unknown, player: PlayerId): MoveCheck<M>;
  applyMove(state: S, move: M, player: PlayerId): S;
  result(state: S): GameResult | null;
  /** Players taking part in the game (to award points). */
  participants(state: S): PlayerId[];
  /**
   * State visible to `viewer` (null = spectator): hides secret information,
   * such as the other players' hands or the deck.
   * If missing, everyone sees everything. The server sends each one only their view.
   */
  playerView?(state: S, viewer: PlayerId | null): unknown;
  /**
   * Time limit: when (ms since the epoch) the game moves on by itself,
   * null if nothing is pending. The server then calls `expire`.
   */
  deadline?(state: S): number | null;
  /** Applies the deadlines passed by `now` (e.g. a turn timed out). */
  expire?(state: S, now: number): S;
}
