import type { GameOption, GameOptions, GameResult, MoveCheck, PlayerId, TurnBasedGame } from '../game';
import { msg } from '../i18n';

/**
 * Classic chess (FIDE rules) on an 8×8 board. Cells are numbered
 * rank * 8 + file: rank 0 is white's first rank (players[0], who moves
 * first), file 0 is the a-file. Pieces are letters as in FEN: uppercase
 * white, lowercase black.
 */
export const CHESS_SIZE = 8;

export type ChessPieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type ChessPiece = ChessPieceType | Uppercase<ChessPieceType>;
export type ChessCell = ChessPiece | null;
export type ChessSide = 0 | 1;
export type ChessPromotion = 'q' | 'r' | 'b' | 'n';
export type ChessTimer = 'none' | 'bullet1' | 'blitz3' | 'blitz5' | 'rapid10' | 'rapid15';
export type ChessEnd =
  | 'checkmate'
  | 'stalemate'
  | 'repetition'
  | 'fifty'
  | 'material'
  | 'time'
  | 'timeDraw'
  | 'agreement'
  | 'resign';

/** Minutes on each player's clock: who runs out of time loses. */
export const CHESS_CLOCK_MINUTES: Record<Exclude<ChessTimer, 'none'>, number> = {
  bullet1: 1,
  blitz3: 3,
  blitz5: 5,
  rapid10: 10,
  rapid15: 15,
};
/** Times the same position must occur for a draw. */
export const CHESS_REPETITIONS = 3;
/** Moves of each player with no captures and no pawn moved: then it's a draw. */
export const CHESS_QUIET_MOVES = 50;

const TIMERS: ChessTimer[] = ['none', 'bullet1', 'blitz3', 'blitz5', 'rapid10', 'rapid15'];

// The numbers in the labels are the constants above (checked by the tests).
export const CHESS_OPTIONS: readonly GameOption[] = [
  {
    id: 'timer',
    label: msg('Tempo'),
    default: 'none',
    choices: [
      { value: 'none', label: msg('Senza limiti di tempo') },
      { value: 'bullet1', label: msg('Bullet: 1 minuto a testa') },
      { value: 'blitz3', label: msg('Blitz: 3 minuti a testa') },
      { value: 'blitz5', label: msg('Blitz: 5 minuti a testa') },
      { value: 'rapid10', label: msg('Rapid: 10 minuti a testa') },
      { value: 'rapid15', label: msg('Rapid: 15 minuti a testa') },
    ],
  },
  {
    id: 'hints',
    label: msg('Suggerimento delle mosse'),
    description: msg('Toccando un pezzo si vedono le caselle dove può andare.'),
    default: true,
  },
];

/** A legal move, with what it does to the board. */
export interface ChessPlay {
  from: number;
  to: number;
  promo?: ChessPromotion;
  /** Cell of the captured piece (differs from `to` with en passant). */
  capture: number | null;
  /** Castling: the rook's start and end cells. */
  castle: [number, number] | null;
  /** The pawn moved two cells: the cell it skipped, open to en passant. */
  ep: number | null;
}

export type ChessMove =
  | { from: number; to: number; promo?: ChessPromotion }
  | { draw: 'offer' | 'accept' | 'decline' }
  | { resign: true };

export interface ChessLast {
  from: number;
  to: number;
  /** Where the captured piece was, and which one. */
  capture: number | null;
  taken: ChessPiece | null;
  castle: [number, number] | null;
  promo: ChessPromotion | null;
}

export interface ChessState {
  /** [white, black]: white starts. */
  players: PlayerId[];
  timer: ChessTimer;
  /** The legal destinations are shown when a piece is chosen. */
  hints: boolean;
  board: ChessCell[];
  turn: ChessSide;
  /** Castling still allowed, as in FEN: K/Q white king/queen side, k/q black. */
  castling: string;
  /** Cell a pawn just skipped (en passant), or null. */
  ep: number | null;
  /** Half-moves since the last capture or pawn move. */
  quiet: number;
  /** Moves played (half-moves, by both). */
  moves: number;
  /** The moves in algebraic notation (Italian letters), in order. */
  log: string[];
  last: ChessLast | null;
  /** The side to move is in check. */
  check: boolean;
  /** Positions since the last capture or pawn move (they can't come back after one). */
  seen: string[];
  /** Side that offered a draw, still waiting for an answer. */
  drawOffer: ChessSide | null;
  /** Move count of the last offer of each side: one offer per turn. */
  offeredAt: [number, number];
  /** Indices of the winners when the game is over (empty = draw). */
  winners: ChessSide[] | null;
  end: ChessEnd | null;
  /** Time left on each clock (ms) when the current turn started. */
  clocks: [number, number] | null;
  turnStart: number;
  /** When the clock of the side to move runs out (ms since the epoch). */
  deadline: number | null;
}

export const chessRank = (cell: number) => Math.floor(cell / CHESS_SIZE);
export const chessFile = (cell: number) => cell % CHESS_SIZE;
export const chessSide = (p: ChessPiece): ChessSide => (p === p.toUpperCase() ? 0 : 1);
export const chessType = (p: ChessPiece) => p.toLowerCase() as ChessPieceType;
/** Name of a cell: file a–h, rank 1–8. */
export const chessCellName = (cell: number) => `${String.fromCharCode(97 + chessFile(cell))}${chessRank(cell) + 1}`;
const pieceOf = (type: ChessPieceType, side: ChessSide) => (side === 0 ? type.toUpperCase() : type) as ChessPiece;

const BACK: ChessPieceType[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];

export function chessStartBoard(): ChessCell[] {
  return Array.from({ length: 64 }, (_, i) => {
    const r = chessRank(i);
    const f = chessFile(i);
    if (r === 0) return pieceOf(BACK[f], 0);
    if (r === 1) return 'P';
    if (r === 6) return 'p';
    if (r === 7) return pieceOf(BACK[f], 1);
    return null;
  });
}

function to(cell: number, dr: number, df: number): number | null {
  const r = chessRank(cell) + dr;
  const f = chessFile(cell) + df;
  return r < 0 || r > 7 || f < 0 || f > 7 ? null : r * 8 + f;
}

const KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]] as const;
const KING = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]] as const;
const ROOK = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
const BISHOP = [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

/** Whether `side` attacks `cell`. */
export function chessAttacked(board: ChessCell[], cell: number, side: ChessSide): boolean {
  const is = (c: number | null, types: string) => {
    if (c === null) return false;
    const p = board[c];
    return !!p && chessSide(p) === side && types.includes(chessType(p));
  };
  // Pawns attack diagonally forward: look backward from the cell.
  const back = side === 0 ? -1 : 1;
  if (is(to(cell, back, -1), 'p') || is(to(cell, back, 1), 'p')) return true;
  for (const [dr, df] of KNIGHT) if (is(to(cell, dr, df), 'n')) return true;
  for (const [dr, df] of KING) if (is(to(cell, dr, df), 'k')) return true;
  const ray = (dirs: readonly (readonly [number, number])[], types: string) => {
    for (const [dr, df] of dirs) {
      let c = to(cell, dr, df);
      while (c !== null) {
        if (board[c]) {
          if (is(c, types)) return true;
          break;
        }
        c = to(c, dr, df);
      }
    }
    return false;
  };
  return ray(ROOK, 'rq') || ray(BISHOP, 'bq');
}

const kingCell = (board: ChessCell[], side: ChessSide) => board.indexOf(side === 0 ? 'K' : 'k');

export const chessInCheck = (board: ChessCell[], side: ChessSide) =>
  chessAttacked(board, kingCell(board, side), (1 - side) as ChessSide);

/** A position to search the moves of. */
export type ChessPosition = Pick<ChessState, 'board' | 'turn' | 'castling' | 'ep'>;

/** Moves that follow the pieces' rules, without checking whether they leave the king in check. */
function pseudoMoves(pos: ChessPosition, capturesOnly = false): ChessPlay[] {
  const { board, turn: side } = pos;
  const out: ChessPlay[] = [];
  const enemy = (c: number) => !!board[c] && chessSide(board[c]!) !== side;
  const add = (from: number, dest: number, extra: Partial<ChessPlay> = {}) => {
    const capture = extra.capture !== undefined ? extra.capture : board[dest] ? dest : null;
    if (capturesOnly && capture === null && !extra.promo) return;
    out.push({ from, to: dest, capture, castle: null, ep: null, ...extra });
  };
  for (let from = 0; from < 64; from++) {
    const p = board[from];
    if (!p || chessSide(p) !== side) continue;
    const type = chessType(p);
    if (type === 'p') {
      const fwd = side === 0 ? 1 : -1;
      const startRank = side === 0 ? 1 : 6;
      const lastRank = side === 0 ? 7 : 0;
      const pawnTo = (dest: number, capture: number | null) => {
        if (chessRank(dest) === lastRank) for (const promo of ['q', 'r', 'b', 'n'] as const) add(from, dest, { capture, promo });
        else add(from, dest, { capture });
      };
      const one = to(from, fwd, 0);
      if (one !== null && !board[one]) {
        pawnTo(one, null);
        const two = to(from, 2 * fwd, 0);
        if (chessRank(from) === startRank && two !== null && !board[two] && !capturesOnly) {
          out.push({ from, to: two, capture: null, castle: null, ep: one });
        }
      }
      for (const df of [-1, 1]) {
        const d = to(from, fwd, df);
        if (d === null) continue;
        if (enemy(d)) pawnTo(d, d);
        else if (d === pos.ep) add(from, d, { capture: d - fwd * 8 });
      }
      continue;
    }
    if (type === 'n' || type === 'k') {
      for (const [dr, df] of type === 'n' ? KNIGHT : KING) {
        const d = to(from, dr, df);
        if (d !== null && (!board[d] || enemy(d))) add(from, d);
      }
      if (type === 'k' && !capturesOnly) castles(pos, from, out);
      continue;
    }
    const dirs = type === 'r' ? ROOK : type === 'b' ? BISHOP : [...ROOK, ...BISHOP];
    for (const [dr, df] of dirs) {
      let d = to(from, dr, df);
      while (d !== null) {
        if (board[d]) {
          if (enemy(d)) add(from, d);
          break;
        }
        add(from, d);
        d = to(d, dr, df);
      }
    }
  }
  return out;
}

/** Castling: rights kept, empty cells between, king not in check nor passing or landing on an attacked cell. */
function castles(pos: ChessPosition, from: number, out: ChessPlay[]) {
  const { board, turn: side } = pos;
  const home = side === 0 ? 4 : 60;
  if (from !== home) return;
  const enemy = (1 - side) as ChessSide;
  const rights = side === 0 ? ['K', 'Q'] : ['k', 'q'];
  const rook = side === 0 ? 'R' : 'r';
  if (chessAttacked(board, home, enemy)) return;
  if (pos.castling.includes(rights[0]) && board[home + 3] === rook && !board[home + 1] && !board[home + 2]) {
    if (!chessAttacked(board, home + 1, enemy) && !chessAttacked(board, home + 2, enemy)) {
      out.push({ from, to: home + 2, capture: null, castle: [home + 3, home + 1], ep: null });
    }
  }
  if (pos.castling.includes(rights[1]) && board[home - 4] === rook && !board[home - 1] && !board[home - 2] && !board[home - 3]) {
    if (!chessAttacked(board, home - 1, enemy) && !chessAttacked(board, home - 2, enemy)) {
      out.push({ from, to: home - 2, capture: null, castle: [home - 4, home - 1], ep: null });
    }
  }
}

/** The board after a move (not checked). */
export function chessApplyBoard(board: ChessCell[], m: Pick<ChessPlay, 'from' | 'to' | 'promo' | 'capture' | 'castle'>): ChessCell[] {
  const next = board.slice();
  const piece = next[m.from]!;
  if (m.capture !== null) next[m.capture] = null;
  next[m.from] = null;
  next[m.to] = m.promo ? pieceOf(m.promo, chessSide(piece)) : piece;
  if (m.castle) {
    next[m.castle[1]] = next[m.castle[0]];
    next[m.castle[0]] = null;
  }
  return next;
}

/** Castling rights left after a move: moving the king or a rook, or capturing a rook at home, loses them. */
function nextCastling(castling: string, m: Pick<ChessPlay, 'from' | 'to'>): string {
  const lost: Record<number, string> = { 0: 'Q', 4: 'KQ', 7: 'K', 56: 'q', 60: 'kq', 63: 'k' };
  let c = castling;
  for (const cell of [m.from, m.to]) for (const r of lost[cell] ?? '') c = c.replace(r, '');
  return c;
}

/** The position after a legal move. */
export function chessAfter(pos: ChessPosition, m: ChessPlay): ChessPosition {
  return {
    board: chessApplyBoard(pos.board, m),
    turn: (1 - pos.turn) as ChessSide,
    castling: nextCastling(pos.castling, m),
    ep: m.ep,
  };
}

/** The legal moves of the side to move. */
export function chessMoves(pos: ChessPosition): ChessPlay[] {
  return pseudoMoves(pos).filter((m) => !chessInCheck(chessApplyBoard(pos.board, m), pos.turn));
}

/**
 * Not enough pieces for either side to checkmate: kings alone, a king with
 * a single bishop or knight, or only bishops all on cells of one color.
 */
export function chessInsufficient(board: ChessCell[]): boolean {
  const others = board.map((p, i) => [p, i] as const).filter(([p]) => p && chessType(p) !== 'k');
  if (others.some(([p]) => 'prq'.includes(chessType(p!)))) return false;
  if (others.length <= 1) return true;
  if (others.every(([p]) => chessType(p!) === 'b')) {
    const color = (c: number) => (chessRank(c) + chessFile(c)) % 2;
    return others.every(([, c]) => color(c) === color(others[0][1]));
  }
  return false;
}

/** `side` can't checkmate at all (only the king, or the king with one bishop or knight): a flag fall is then a draw. */
function cannotMate(board: ChessCell[], side: ChessSide): boolean {
  const own = board.filter((p) => p && chessSide(p) === side && chessType(p) !== 'k') as ChessPiece[];
  return own.length === 0 || (own.length === 1 && 'bn'.includes(chessType(own[0])));
}

/** Key of a position for repetitions: en passant counts only when it can be played. */
function positionKey(pos: ChessPosition, legal: ChessPlay[]): string {
  const ep = pos.ep !== null && legal.some((m) => m.to === pos.ep && pos.board[m.from] && chessType(pos.board[m.from]!) === 'p');
  return `${pos.board.map((c) => c ?? '.').join('')}${pos.turn}${pos.castling}${ep ? pos.ep : ''}`;
}

/** Italian letters of the pieces, as in the Italian algebraic notation (R re, D donna, T torre, A alfiere, C cavallo). */
const LETTERS: Record<ChessPieceType, string> = { k: 'R', q: 'D', r: 'T', b: 'A', n: 'C', p: '' };

/** A move in algebraic notation (Italian letters): e4, Cf3, Axe5, O-O, e8=D+, Dh7#. */
export function chessNotation(pos: ChessPosition, m: ChessPlay, legal = chessMoves(pos)): string {
  const piece = pos.board[m.from]!;
  const type = chessType(piece);
  let san: string;
  if (m.castle) san = chessFile(m.to) === 6 ? 'O-O' : 'O-O-O';
  else {
    const dest = chessCellName(m.to);
    const x = m.capture !== null ? 'x' : '';
    if (type === 'p') {
      san = `${x ? chessCellName(m.from)[0] : ''}${x}${dest}${m.promo ? `=${LETTERS[m.promo]}` : ''}`;
    } else {
      const rivals = legal.filter((o) => o.to === m.to && o.from !== m.from && pos.board[o.from] === piece);
      let from = '';
      if (rivals.length) {
        const sameFile = rivals.some((o) => chessFile(o.from) === chessFile(m.from));
        const sameRank = rivals.some((o) => chessRank(o.from) === chessRank(m.from));
        from = !sameFile ? chessCellName(m.from)[0] : !sameRank ? chessCellName(m.from)[1] : chessCellName(m.from);
      }
      san = `${LETTERS[type]}${from}${x}${dest}`;
    }
  }
  const next = chessAfter(pos, m);
  if (chessInCheck(next.board, next.turn)) san += chessMoves(next).length ? '+' : '#';
  return san;
}

const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

const deadlineFor = (clocks: [number, number] | null, turn: ChessSide, now: number) => (clocks ? now + clocks[turn] : null);

const spend = (s: ChessState, now: number) =>
  s.clocks && (s.clocks.map((ms, i) => (i === s.turn ? Math.max(0, ms - (now - s.turnStart)) : ms)) as [number, number]);

const sameMove = (a: Pick<ChessPlay, 'from' | 'to' | 'promo'>, b: Pick<ChessPlay, 'from' | 'to' | 'promo'>) =>
  a.from === b.from && a.to === b.to && (a.promo ?? null) === (b.promo ?? null);

/** Plays a legal move. */
function play(s: ChessState, m: ChessPlay, now: number): ChessState {
  const legalHere = chessMoves(s);
  const san = chessNotation(s, m, legalHere);
  const pos = chessAfter(s, m);
  const pawn = chessType(s.board[m.from]!) === 'p';
  const reset = pawn || m.capture !== null;
  const quiet = reset ? 0 : s.quiet + 1;
  const legal = chessMoves(pos);
  const key = positionKey(pos, legal);
  const seen = reset ? [key] : [...s.seen, key];
  const check = chessInCheck(pos.board, pos.turn);
  let winners: ChessSide[] | null = null;
  let end: ChessEnd | null = null;
  if (!legal.length) {
    winners = check ? [s.turn] : [];
    end = check ? 'checkmate' : 'stalemate';
  } else if (chessInsufficient(pos.board)) {
    winners = [];
    end = 'material';
  } else if (seen.filter((k) => k === key).length >= CHESS_REPETITIONS) {
    winners = [];
    end = 'repetition';
  } else if (quiet >= CHESS_QUIET_MOVES * 2) {
    winners = [];
    end = 'fifty';
  }
  const clocks = spend(s, now);
  return {
    ...s,
    ...pos,
    quiet,
    moves: s.moves + 1,
    log: [...s.log, san],
    last: {
      from: m.from,
      to: m.to,
      capture: m.capture,
      taken: m.capture === null ? null : s.board[m.capture],
      castle: m.castle,
      promo: m.promo ?? null,
    },
    check,
    seen,
    // Moving instead of answering turns the offer down.
    drawOffer: s.drawOffer === s.turn ? s.drawOffer : null,
    winners,
    end,
    clocks,
    turnStart: now,
    deadline: winners ? null : deadlineFor(clocks, pos.turn, now),
  };
}

const fail = (error: string): MoveCheck<ChessMove> => ({ ok: false, error });

const isCell = (c: unknown): c is number => Number.isInteger(c) && (c as number) >= 0 && (c as number) < 64;

export const chess: TurnBasedGame<ChessState, ChessMove> = {
  id: 'chess',
  minPlayers: 2,
  maxPlayers: 2,
  options: CHESS_OPTIONS,

  setup(players, options?: GameOptions) {
    const timer = pick<ChessTimer>(options?.timer, TIMERS, 'none');
    const clockMs = timer === 'none' ? null : CHESS_CLOCK_MINUTES[timer] * 60_000;
    const clocks: [number, number] | null = clockMs === null ? null : [clockMs, clockMs];
    const pos: ChessPosition = { board: chessStartBoard(), turn: 0, castling: 'KQkq', ep: null };
    const now = Date.now();
    return {
      players: players.slice(0, 2),
      timer,
      hints: options?.hints !== false,
      ...pos,
      quiet: 0,
      moves: 0,
      log: [],
      last: null,
      check: false,
      seen: [positionKey(pos, chessMoves(pos))],
      drawOffer: null,
      offeredAt: [-1, -1],
      winners: null,
      end: null,
      clocks,
      turnStart: now,
      deadline: deadlineFor(clocks, 0, now),
    };
  },

  currentPlayer: (s) => (s.winners ? null : s.players[s.turn]),

  checkMove(s, move, player) {
    if (s.winners) return fail(msg('La partita è finita'));
    const side = s.players.indexOf(player);
    if (side < 0) return fail(msg('Non sei in questa partita'));
    // The clock ran out but the server hasn't applied it yet (its timer can be a few ms late).
    if (s.clocks && s.deadline !== null && Date.now() > s.deadline) return fail(msg('Tempo scaduto'));
    const raw = typeof move === 'object' && move !== null ? (move as Record<string, unknown>) : {};
    if ('resign' in raw) return raw.resign === true ? { ok: true, move: { resign: true } } : fail(msg('Mossa non valida'));
    if ('draw' in raw) {
      const draw = raw.draw;
      if (draw === 'offer') {
        if (side !== s.turn) return fail(msg('Non è il tuo turno'));
        if (s.drawOffer !== null || s.offeredAt[side] === s.moves) return fail(msg('Hai già proposto la patta'));
        return { ok: true, move: { draw } };
      }
      if (draw === 'accept' || draw === 'decline') {
        if (s.drawOffer === null || s.drawOffer === side) return fail(msg('Nessuna proposta di patta'));
        return { ok: true, move: { draw } };
      }
      return fail(msg('Mossa non valida'));
    }
    if (side !== s.turn) return fail(msg('Non è il tuo turno'));
    const { from, to: dest, promo } = raw;
    if (!isCell(from) || !isCell(dest) || (promo !== undefined && !['q', 'r', 'b', 'n'].includes(promo as string))) {
      return fail(msg('Mossa non valida'));
    }
    const legal = chessMoves(s);
    const wanted = { from, to: dest, promo: promo as ChessPromotion | undefined };
    const found = legal.find((m) => sameMove(m, wanted));
    if (found) return { ok: true, move: { from, to: dest, ...(found.promo ? { promo: found.promo } : {}) } };
    if (legal.some((m) => m.from === from && m.to === dest)) return fail(msg('Scegli il pezzo della promozione'));
    if (pseudoMoves(s).some((m) => m.from === from && m.to === dest)) {
      return fail(s.check ? msg('Devi parare lo scacco') : msg('Il re resterebbe sotto scacco'));
    }
    return fail(msg('Mossa non valida'));
  },

  applyMove(s, move, player) {
    const side = s.players.indexOf(player) as ChessSide;
    const now = Date.now();
    if ('resign' in move) {
      return { ...s, drawOffer: null, winners: [(1 - side) as ChessSide], end: 'resign', clocks: spend(s, now), turnStart: now, deadline: null };
    }
    if ('draw' in move) {
      if (move.draw === 'offer') {
        const offeredAt = s.offeredAt.map((m, i) => (i === side ? s.moves : m)) as [number, number];
        return { ...s, drawOffer: side, offeredAt };
      }
      if (move.draw === 'decline') return { ...s, drawOffer: null };
      return { ...s, drawOffer: null, winners: [], end: 'agreement', clocks: spend(s, now), turnStart: now, deadline: null };
    }
    const found = chessMoves(s).find((m) => sameMove(m, move))!;
    return play(s, found, now);
  },

  result: (s): GameResult | null => (s.winners ? { winners: s.winners.map((i) => s.players[i]) } : null),

  participants: (s) => s.players,

  playerView: (s) => chessView(s),

  deadline: (s) => (s.winners ? null : s.deadline),

  expire(s, now) {
    if (s.winners || s.deadline === null || s.deadline > now || !s.clocks) return s;
    const clocks = s.clocks.map((ms, i) => (i === s.turn ? 0 : ms)) as [number, number];
    // Out of time: the opponent wins, unless they couldn't checkmate anyway.
    const other = (1 - s.turn) as ChessSide;
    const draw = cannotMate(s.board, other);
    return { ...s, clocks, winners: draw ? [] : [other], end: draw ? 'timeDraw' : 'time', drawOffer: null, deadline: null, turnStart: now };
  },
};

export interface ChessView extends Omit<ChessState, 'seen'> {
  /** Time left on each clock right now (ms). */
  clockLeft: [number, number] | null;
}

/** The state with the time left, as of `now` (the positions seen aren't needed). */
export function chessView(s: ChessState, now = Date.now()): ChessView {
  const { seen: _seen, ...rest } = s;
  const elapsed = s.winners ? 0 : Math.max(0, now - s.turnStart);
  return {
    ...rest,
    clockLeft: s.clocks && (s.clocks.map((ms, i) => (i === s.turn ? Math.max(0, ms - elapsed) : ms)) as [number, number]),
  };
}

/** Value of each piece in pawns, for the material count shown next to the players. */
export const CHESS_POINTS: Record<ChessPieceType, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

/* Computer: negamax with alpha-beta pruning, quiescence on captures and piece-square tables. */

const WIN = 1_000_000;
const VALUE: Record<ChessPieceType, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };

// Piece-square tables (white's view, rank 8 first), from the "simplified evaluation function".
// prettier-ignore
const PST: Record<ChessPieceType, number[]> = {
  p: [
    0, 0, 0, 0, 0, 0, 0, 0,
    50, 50, 50, 50, 50, 50, 50, 50,
    10, 10, 20, 30, 30, 20, 10, 10,
    5, 5, 10, 25, 25, 10, 5, 5,
    0, 0, 0, 20, 20, 0, 0, 0,
    5, -5, -10, 0, 0, -10, -5, 5,
    5, 10, 10, -20, -20, 10, 10, 5,
    0, 0, 0, 0, 0, 0, 0, 0,
  ],
  n: [
    -50, -40, -30, -30, -30, -30, -40, -50,
    -40, -20, 0, 0, 0, 0, -20, -40,
    -30, 0, 10, 15, 15, 10, 0, -30,
    -30, 5, 15, 20, 20, 15, 5, -30,
    -30, 0, 15, 20, 20, 15, 0, -30,
    -30, 5, 10, 15, 15, 10, 5, -30,
    -40, -20, 0, 5, 5, 0, -20, -40,
    -50, -40, -30, -30, -30, -30, -40, -50,
  ],
  b: [
    -20, -10, -10, -10, -10, -10, -10, -20,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -10, 0, 5, 10, 10, 5, 0, -10,
    -10, 5, 5, 10, 10, 5, 5, -10,
    -10, 0, 10, 10, 10, 10, 0, -10,
    -10, 10, 10, 10, 10, 10, 10, -10,
    -10, 5, 0, 0, 0, 0, 5, -10,
    -20, -10, -10, -10, -10, -10, -10, -20,
  ],
  r: [
    0, 0, 0, 0, 0, 0, 0, 0,
    5, 10, 10, 10, 10, 10, 10, 5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    0, 0, 0, 5, 5, 0, 0, 0,
  ],
  q: [
    -20, -10, -10, -5, -5, -10, -10, -20,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -10, 0, 5, 5, 5, 5, 0, -10,
    -5, 0, 5, 5, 5, 5, 0, -5,
    0, 0, 5, 5, 5, 5, 0, -5,
    -10, 5, 5, 5, 5, 5, 0, -10,
    -10, 0, 5, 0, 0, 0, 0, -10,
    -20, -10, -10, -5, -5, -10, -10, -20,
  ],
  k: [
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -20, -30, -30, -40, -40, -30, -30, -20,
    -10, -20, -20, -20, -20, -20, -20, -10,
    20, 20, 0, 0, 0, 0, 20, 20,
    20, 30, 10, 0, 0, 10, 30, 20,
  ],
};
// In the endgame the king comes to the center.
// prettier-ignore
const KING_END = [
  -50, -40, -30, -20, -20, -30, -40, -50,
  -30, -20, -10, 0, 0, -10, -20, -30,
  -30, -10, 20, 30, 30, 20, -10, -30,
  -30, -10, 30, 40, 40, 30, -10, -30,
  -30, -10, 30, 40, 40, 30, -10, -30,
  -30, -10, 20, 30, 30, 20, -10, -30,
  -30, -30, 0, 0, 0, 0, -30, -30,
  -50, -30, -30, -30, -30, -30, -30, -50,
];

/** Score of the board for `side`, in centipawns. */
export function chessEvaluate(board: ChessCell[], side: ChessSide): number {
  let heavy = 0;
  for (const p of board) if (p && 'qrbn'.includes(chessType(p))) heavy += VALUE[chessType(p)];
  const endgame = heavy <= 2 * VALUE.r + 2 * VALUE.b;
  let score = 0;
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (!p) continue;
    const type = chessType(p);
    const s = chessSide(p);
    // Tables are written from rank 8 down, as seen by white.
    const idx = s === 0 ? (7 - chessRank(i)) * 8 + chessFile(i) : chessRank(i) * 8 + chessFile(i);
    const table = type === 'k' && endgame ? KING_END : PST[type];
    score += (s === side ? 1 : -1) * (VALUE[type] + table[idx]);
  }
  return score;
}

class Timeout extends Error {}

interface Search {
  until: number;
  nodes: number;
}

/** Captures of the most valuable piece with the least valuable first. */
function order(board: ChessCell[], moves: ChessPlay[], first?: ChessPlay): ChessPlay[] {
  const score = (m: ChessPlay) =>
    (first && sameMove(m, first) ? 100_000 : 0) +
    (m.capture !== null ? 10 * VALUE[chessType(board[m.capture]!)] - VALUE[chessType(board[m.from]!)] + 1000 : 0) +
    (m.promo ? VALUE[m.promo] : 0);
  return moves.map((m) => [score(m), m] as const).sort((a, b) => b[0] - a[0]).map(([, m]) => m);
}

function tick(search: Search) {
  if (++search.nodes % 1024 === 0 && Date.now() > search.until) throw new Timeout();
}

function quiesce(pos: ChessPosition, alpha: number, beta: number, search: Search, depth = 0): number {
  tick(search);
  const stand = chessEvaluate(pos.board, pos.turn);
  if (stand >= beta || depth > 6) return stand;
  if (stand > alpha) alpha = stand;
  for (const m of order(pos.board, pseudoMoves(pos, true))) {
    const board = chessApplyBoard(pos.board, m);
    if (chessInCheck(board, pos.turn)) continue;
    const score = -quiesce(chessAfter(pos, m), -beta, -alpha, search, depth + 1);
    if (score >= beta) return score;
    if (score > alpha) alpha = score;
  }
  return alpha;
}

function negamax(pos: ChessPosition, depth: number, ply: number, alpha: number, beta: number, search: Search): number {
  tick(search);
  if (depth <= 0) return quiesce(pos, alpha, beta, search);
  let best = -Infinity;
  let any = false;
  for (const m of order(pos.board, pseudoMoves(pos))) {
    const board = chessApplyBoard(pos.board, m);
    if (chessInCheck(board, pos.turn)) continue;
    any = true;
    const score = -negamax(chessAfter(pos, m), depth - 1, ply + 1, -beta, -alpha, search);
    if (score > best) best = score;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  if (!any) return chessInCheck(pos.board, pos.turn) ? ply - WIN : 0;
  return best;
}

export type ChessLevel = 'facile' | 'media' | 'difficile';

/** How far the computer looks ahead, how long it may think and how often it plays a random move. */
export const CHESS_CPU: Record<ChessLevel, { depth: number; ms: number; mistakes: number }> = {
  facile: { depth: 1, ms: 300, mistakes: 0.3 },
  media: { depth: 2, ms: 800, mistakes: 0.05 },
  difficile: { depth: 5, ms: 2500, mistakes: 0 },
};

/**
 * Computer move: searches deeper and deeper up to `depth` (plus the
 * captures that follow), stopping after `ms`; `mistakes` = probability of
 * playing a random move.
 */
export function chessCpuMove(
  pos: ChessPosition,
  { depth, ms, mistakes }: { depth: number; ms: number; mistakes: number } = CHESS_CPU.media,
  random: () => number = Math.random,
): { from: number; to: number; promo?: ChessPromotion } {
  const legal = chessMoves(pos);
  const pickOf = (list: ChessPlay[]) => {
    const m = list[Math.floor(random() * list.length)];
    return { from: m.from, to: m.to, ...(m.promo ? { promo: m.promo } : {}) };
  };
  if (random() < mistakes) return pickOf(legal);
  const search: Search = { until: Date.now() + ms, nodes: 0 };
  let bestMoves: ChessPlay[] = legal;
  for (let d = 1; d <= depth; d++) {
    try {
      let best = -Infinity;
      let found: ChessPlay[] = [];
      for (const m of order(pos.board, legal, bestMoves[0])) {
        const score = -negamax(chessAfter(pos, m), d - 1, 1, -Infinity, -best + 1, search);
        if (score > best) {
          best = score;
          found = [m];
        } else if (score === best) found.push(m);
      }
      bestMoves = found;
      // A mate found: no need to look further.
      if (best > WIN - 100) break;
    } catch (e) {
      if (e instanceof Timeout) break;
      throw e;
    }
  }
  return pickOf(bestMoves);
}

/** The computer accepts a draw when it isn't ahead. */
export const chessCpuAcceptsDraw = (s: Pick<ChessState, 'board'>, side: ChessSide) => chessEvaluate(s.board, side) <= 50;
