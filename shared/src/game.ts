export type PlayerId = string;

/** Chi ha vinto: più giocatori nei giochi a squadre, nessuno se è pareggio. */
export interface GameResult {
  winners: PlayerId[];
}

/** Elenco leggibile dei nomi: "A", "A e B", "A, B e C". */
export function joinNames(names: string[]): string {
  return names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;
}

/** Variante di regola attivabile dall'host prima della partita (sì/no). */
export interface GameOption {
  id: string;
  label: string;
  description?: string;
  default: boolean;
}

/** Valori delle varianti scelte, per id. */
export type GameOptions = Record<string, boolean>;

/** Valori di default delle varianti di un gioco. */
export function defaultOptions(defs: readonly GameOption[] = []): GameOptions {
  return Object.fromEntries(defs.map((o) => [o.id, o.default]));
}

/** Pulisce varianti arrivate dall'esterno (non fidate): solo id noti, solo booleani. */
export function cleanOptions(defs: readonly GameOption[] = [], raw: unknown): GameOptions {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return Object.fromEntries(
    defs.map((o) => [o.id, typeof src[o.id] === 'boolean' ? (src[o.id] as boolean) : o.default]),
  );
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
  /** Varianti di regola che l'host può scegliere nella stanza. */
  options?: readonly GameOption[];
  /** Errore se la partita non si può giocare con questo numero di giocatori. */
  checkPlayers?(count: number): string | null;
  /** `options` contiene sempre un valore per ogni variante dichiarata. */
  setup(players: PlayerId[], options?: GameOptions): S;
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
