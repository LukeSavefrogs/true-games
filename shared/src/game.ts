export type PlayerId = string;

/** winner === null significa pareggio */
export interface GameResult {
  winner: PlayerId | null;
}

export type MoveCheck<M> = { ok: true; move: M } | { ok: false; error: string };

/**
 * Regole di un gioco a turni. Sono pure e condivise: il server le usa come
 * autorità nelle partite online, il client per le partite locali.
 */
export interface TurnBasedGame<S, M> {
  id: string;
  minPlayers: number;
  maxPlayers: number;
  setup(players: PlayerId[]): S;
  currentPlayer(state: S): PlayerId | null;
  /** Valida una mossa arrivata dall'esterno (non fidata). */
  checkMove(state: S, move: unknown, player: PlayerId): MoveCheck<M>;
  applyMove(state: S, move: M, player: PlayerId): S;
  result(state: S): GameResult | null;
  /** Giocatori che partecipano alla partita (per assegnare i punti). */
  participants(state: S): PlayerId[];
}
