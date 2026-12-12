export type PlayerId = string;

/** Who won: several players in team games, none on a draw. */
export interface GameResult {
  winners: PlayerId[];
}

/** Readable list of names: "A", "A e B", "A, B e C". */
export function joinNames(names: string[]): string {
  return names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;
}

/** Rule variant the host can toggle before the game (yes/no). */
export interface GameOption {
  id: string;
  label: string;
  description?: string;
  default: boolean;
}

/** Values of the chosen variants, by id. */
export type GameOptions = Record<string, boolean>;

/** Default values of a game's variants. */
export function defaultOptions(defs: readonly GameOption[] = []): GameOptions {
  return Object.fromEntries(defs.map((o) => [o.id, o.default]));
}

/** Sanitizes variants from outside (untrusted): known ids only, booleans only. */
export function cleanOptions(defs: readonly GameOption[] = [], raw: unknown): GameOptions {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return Object.fromEntries(
    defs.map((o) => [o.id, typeof src[o.id] === 'boolean' ? (src[o.id] as boolean) : o.default]),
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
}
