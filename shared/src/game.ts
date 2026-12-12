export type PlayerId = string;

/** Chi ha vinto: più giocatori nei giochi a squadre, nessuno se è pareggio. */
export interface GameResult {
  winners: PlayerId[];
}

/** Elenco leggibile dei nomi: "A", "A e B", "A, B e C". */
export function joinNames(names: string[]): string {
  return names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;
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
  /**
   * Stato che può vedere `viewer` (null = spettatore): serve a nascondere le
   * informazioni segrete, come le carte in mano agli altri o il mazzo.
   * Se manca, tutti vedono tutto. Il server manda a ognuno solo la sua vista.
   */
  playerView?(state: S, viewer: PlayerId | null): unknown;
}
