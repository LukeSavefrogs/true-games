import type { GameResult, MoveCheck, PlayerId, TurnBasedGame } from '../game';

/**
 * Progresso di una pedina:
 *  -1      nella base
 *  0..50   sul percorso comune (0 = casella di partenza del proprio colore)
 *  51..55  nella colonna di arrivo
 *  56      arrivata
 */
export const LUDO_BASE = -1;
export const LUDO_LAST_TRACK = 50;
export const LUDO_HOME = 56;
export const LUDO_TRACK_LEN = 52;
export const LUDO_TOKENS = 4;

export type LudoEvent = 'nessuna-mossa' | 'tre-sei' | 'mangiata' | 'arrivata' | 'uscita';

export interface LudoState {
  players: PlayerId[];
  /** Colore (0..3, in senso orario) di ogni giocatore. */
  colors: number[];
  /** tokens[giocatore][pedina] = progresso */
  tokens: number[][];
  turn: number;
  /** Valore del dado ancora da usare; null = bisogna tirare. */
  dice: number | null;
  /** 6 consecutivi nel turno in corso. */
  sixes: number;
  /** Ultima azione, per mostrarla nell'interfaccia. */
  last: { player: number; value: number; event: LudoEvent | null } | null;
  /** Numero di tiri fatti: cambia a ogni lancio, serve ad animare il dado. */
  rolls: number;
  winner: number | null;
}

export type LudoMove = { type: 'roll' } | { type: 'move'; token: number };

/** Colori usati in base al numero di giocatori (2 giocatori: colori opposti). */
const COLOR_SETS: Record<number, number[]> = { 2: [0, 2], 3: [0, 1, 2], 4: [0, 1, 2, 3] };

/** Casella assoluta del percorso comune (0..51) per una pedina sul percorso. */
export const ludoSquare = (color: number, progress: number) =>
  (color * 13 + progress) % LUDO_TRACK_LEN;

/** Le caselle di partenza sono sicure. */
export const ludoIsSafe = (square: number) => square % 13 === 0;

const onTrack = (p: number) => p >= 0 && p <= LUDO_LAST_TRACK;

/** Pedine che il giocatore di turno può muovere con il dado attuale. */
export function ludoLegalTokens(s: LudoState): number[] {
  if (s.dice === null || s.winner !== null) return [];
  const dice = s.dice;
  return s.tokens[s.turn].flatMap((p, i) => {
    if (p === LUDO_BASE) return dice === 6 ? [i] : [];
    if (p === LUDO_HOME) return [];
    return p + dice <= LUDO_HOME ? [i] : [];
  });
}

/** Dove finirebbe la pedina (progresso), senza applicare la mossa. */
const target = (p: number, dice: number) => (p === LUDO_BASE ? 0 : p + dice);

/** Pedine avversarie che verrebbero mangiate arrivando su `progress`. */
function victims(s: LudoState, player: number, progress: number): [number, number][] {
  if (!onTrack(progress)) return [];
  const sq = ludoSquare(s.colors[player], progress);
  if (ludoIsSafe(sq)) return [];
  const out: [number, number][] = [];
  s.tokens.forEach((toks, pl) => {
    if (pl === player) return;
    toks.forEach((p, t) => {
      if (onTrack(p) && ludoSquare(s.colors[pl], p) === sq) out.push([pl, t]);
    });
  });
  return out;
}

const fail = (error: string): MoveCheck<LudoMove> => ({ ok: false, error });

const nextTurn = (s: LudoState): Pick<LudoState, 'turn' | 'dice' | 'sixes'> => ({
  turn: (s.turn + 1) % s.players.length,
  dice: null,
  sixes: 0,
});

export const ludo: TurnBasedGame<LudoState, LudoMove> = {
  id: 'ludo',
  minPlayers: 2,
  maxPlayers: 4,

  setup: (players) => {
    const list = players.slice(0, 4);
    return {
      players: list,
      colors: COLOR_SETS[list.length] ?? COLOR_SETS[4].slice(0, list.length),
      tokens: list.map(() => Array<number>(LUDO_TOKENS).fill(LUDO_BASE)),
      turn: 0,
      dice: null,
      sixes: 0,
      last: null,
      rolls: 0,
      winner: null,
    };
  },

  currentPlayer: (s) => (s.winner !== null ? null : s.players[s.turn]),

  checkMove(s, move, player) {
    if (s.winner !== null) return fail('La partita è finita');
    if (s.players[s.turn] !== player) return fail('Non è il tuo turno');
    if (typeof move !== 'object' || move === null) return fail('Mossa non valida');
    const m = move as { type?: unknown; token?: unknown };
    if (m.type === 'roll') {
      if (s.dice !== null) return fail('Devi prima muovere una pedina');
      return { ok: true, move: { type: 'roll' } };
    }
    if (m.type === 'move') {
      if (s.dice === null) return fail('Prima tira il dado');
      const token = m.token;
      if (typeof token !== 'number' || !Number.isInteger(token) || token < 0 || token >= LUDO_TOKENS) {
        return fail('Pedina non valida');
      }
      if (!ludoLegalTokens(s).includes(token)) return fail('Questa pedina non può muoversi');
      return { ok: true, move: { type: 'move', token } };
    }
    return fail('Mossa non valida');
  },

  applyMove(s, move) {
    if (move.type === 'roll') {
      const value = 1 + Math.floor(Math.random() * 6);
      const sixes = value === 6 ? s.sixes + 1 : 0;
      const rolled = { ...s, dice: value, sixes, rolls: s.rolls + 1 };
      const last = (event: LudoEvent | null) => ({ player: s.turn, value, event });
      // Tre 6 di fila: il turno passa.
      if (sixes === 3) return { ...rolled, ...nextTurn(s), last: last('tre-sei') };
      if (ludoLegalTokens(rolled).length === 0) {
        // Nessuna mossa: con un 6 si ritira, altrimenti il turno passa.
        const after = value === 6 ? { dice: null } : nextTurn(s);
        return { ...rolled, ...after, last: last('nessuna-mossa') };
      }
      return { ...rolled, last: last(null) };
    }

    const dice = s.dice!;
    const me = s.turn;
    const from = s.tokens[me][move.token];
    const to = target(from, dice);
    const eaten = victims(s, me, to);
    const tokens = s.tokens.map((toks) => toks.slice());
    tokens[me][move.token] = to;
    for (const [pl, t] of eaten) tokens[pl][t] = LUDO_BASE;

    const event: LudoEvent | null =
      eaten.length > 0 ? 'mangiata' : to === LUDO_HOME ? 'arrivata' : from === LUDO_BASE ? 'uscita' : null;
    const won = tokens[me].every((p) => p === LUDO_HOME);
    const base = { ...s, tokens, last: { player: me, value: dice, event } };
    if (won) return { ...base, dice: null, winner: me };
    // Con il 6 si ritira.
    if (dice === 6) return { ...base, dice: null };
    return { ...base, ...nextTurn(s) };
  },

  result(s): GameResult | null {
    return s.winner === null ? null : { winners: [s.players[s.winner]] };
  },

  participants: (s) => s.players,
};

/**
 * Mossa del computer: tira se deve, altrimenti sceglie la pedina preferendo
 * mangiare, arrivare, uscire dalla base e mettersi al sicuro.
 */
export function ludoCpuMove(s: LudoState): LudoMove {
  if (s.dice === null) return { type: 'roll' };
  const dice = s.dice;
  const me = s.turn;
  const legal = ludoLegalTokens(s);

  const threatened = (progress: number) => {
    if (!onTrack(progress)) return false;
    const sq = ludoSquare(s.colors[me], progress);
    if (ludoIsSafe(sq)) return false;
    return s.tokens.some((toks, pl) =>
      pl !== me &&
      toks.some((p) => {
        if (!onTrack(p)) return false;
        const dist = (sq - ludoSquare(s.colors[pl], p) + LUDO_TRACK_LEN) % LUDO_TRACK_LEN;
        return dist >= 1 && dist <= 6 && p + dist <= LUDO_LAST_TRACK;
      }),
    );
  };

  const scored = legal.map((t) => {
    const from = s.tokens[me][t];
    const to = target(from, dice);
    let score = Math.random(); // spareggio
    score += victims(s, me, to).length * 100;
    if (to === LUDO_HOME) score += 80;
    if (from === LUDO_BASE) score += 60;
    if (onTrack(from) && to > LUDO_LAST_TRACK) score += 40;
    if (threatened(from) && !threatened(to)) score += 25;
    if (threatened(to)) score -= 30;
    score += to / 10;
    return { t, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return { type: 'move', token: scored[0].t };
}
