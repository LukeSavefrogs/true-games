import { Chess, type Move, type Square } from 'chess.js';
import type { GameOption, GameOptions, GameResult, MoveCheck, PlayerId, TurnBasedGame } from '../game';
import { msg } from '../i18n';

/**
 * Classic chess (FIDE rules). The rules themselves (legal moves, check,
 * checkmate, stalemate, draws) come from chess.js; here they become a
 * TurnBasedGame with clocks, draw offers and resignation. The state keeps
 * the moves played (to replay them, so chess.js sees repetitions) and the
 * position as FEN, plus the board as 64 cells for the client: cell =
 * rank * 8 + file, rank 0 is white's first rank (players[0], who moves
 * first), file 0 the a-file. Pieces are letters as in FEN: uppercase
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
  'checkmate' | 'stalemate' | 'repetition' | 'fifty' | 'material' | 'time' | 'timeDraw' | 'agreement' | 'resign';

/** Minutes on each player's clock: who runs out of time loses. */
export const CHESS_CLOCK_MINUTES: Record<Exclude<ChessTimer, 'none'>, number> = {
  bullet1: 1,
  blitz3: 3,
  blitz5: 5,
  rapid10: 10,
  rapid15: 15,
};
/** Times the same position must occur for a draw (as chess.js counts them). */
export const CHESS_REPETITIONS = 3;
/** Moves of each player with no captures and no pawn moved: then it's a draw (as in chess.js). */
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

/** A legal move, with what it does to the board (to show it). */
export interface ChessPlay {
  from: number;
  to: number;
  promo?: ChessPromotion;
  /** Cell of the captured piece (differs from `to` with en passant). */
  capture: number | null;
  /** Castling: the rook's start and end cells. */
  castle: [number, number] | null;
}

export type ChessMove =
  { from: number; to: number; promo?: ChessPromotion } | { draw: 'offer' | 'accept' | 'decline' } | { resign: true };

export interface ChessLast {
  from: number;
  to: number;
  /** Where the captured piece was, and which one. */
  capture: number | null;
  taken: ChessPiece | null;
  castle: [number, number] | null;
  promo: ChessPromotion | null;
}

/** A position, as FEN. */
export interface ChessPosition {
  fen: string;
}

export interface ChessState extends ChessPosition {
  /** [white, black]: white starts. */
  players: PlayerId[];
  timer: ChessTimer;
  /** The legal destinations are shown when a piece is chosen. */
  hints: boolean;
  /** The starting position (FEN): the standard one, unless the game starts from another. */
  start: string;
  /** The moves played from `start`, as from-to squares and promotion ("e2e4", "e7e8q"). */
  history: string[];
  /** The board of `fen`, as 64 cells. */
  board: ChessCell[];
  turn: ChessSide;
  /** Moves played (half-moves, by both). */
  moves: number;
  /** The moves in standard algebraic notation (English letters), in order. */
  log: string[];
  last: ChessLast | null;
  /** The side to move is in check. */
  check: boolean;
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
/** Name of a cell: file a–h, rank 1–8 (the squares of chess.js). */
export const chessCellName = (cell: number) =>
  `${String.fromCharCode(97 + chessFile(cell))}${chessRank(cell) + 1}` as Square;
/** Cell of a square name. */
export const chessCell = (square: string) => (Number(square[1]) - 1) * CHESS_SIZE + square.charCodeAt(0) - 97;
const pieceOf = (type: ChessPieceType, side: ChessSide) => (side === 0 ? type.toUpperCase() : type) as ChessPiece;

/** The 64 cells of a chess.js game. */
function cellsOf(game: Chess): ChessCell[] {
  const cells: ChessCell[] = Array(64).fill(null);
  game.board().forEach((row, i) =>
    row.forEach((p, f) => {
      if (p) cells[(7 - i) * 8 + f] = pieceOf(p.type, p.color === 'w' ? 0 : 1);
    }),
  );
  return cells;
}

export const CHESS_START_FEN = new Chess().fen();

export const chessStartBoard = (): ChessCell[] => cellsOf(new Chess());

/** A chess.js move as cells, with the captured piece and the castling rook. */
function playOf(m: Move): ChessPlay {
  const from = chessCell(m.from);
  const to = chessCell(m.to);
  const capture = !m.captured ? null : m.isEnPassant() ? chessRank(from) * 8 + chessFile(to) : to;
  const castle: [number, number] | null = m.isKingsideCastle()
    ? [from + 3, from + 1]
    : m.isQueensideCastle()
      ? [from - 4, from - 1]
      : null;
  return { from, to, ...(m.promotion ? { promo: m.promotion as ChessPromotion } : {}), capture, castle };
}

/** The legal moves of the side to move. */
export function chessMoves(pos: ChessPosition): ChessPlay[] {
  return new Chess(pos.fen).moves({ verbose: true }).map(playOf);
}

const uci = (m: { from: number; to: number; promo?: ChessPromotion }) =>
  `${chessCellName(m.from)}${chessCellName(m.to)}${m.promo ?? ''}`;
const fromUci = (text: string) => ({ from: text.slice(0, 2), to: text.slice(2, 4), promotion: text[4] });

// The last game replayed, kept to add the next move without replaying it all again.
let cached: { history: string[]; game: Chess } | null = null;

/** The game of the moves played, replayed from the start so chess.js knows the repetitions. */
function replay({ start, history }: Pick<ChessState, 'start' | 'history'>): Chess {
  if (cached?.history === history) return cached.game;
  const game = new Chess(start);
  for (const m of history) game.move(fromUci(m));
  return game;
}

/**
 * A game starting from the position `fen` (e.g. a puzzle or a test), with
 * the given options. Throws if the position isn't valid.
 */
export function chessFromFen(players: PlayerId[], fen: string, options?: GameOptions): ChessState {
  const game = new Chess(fen);
  const s = chess.setup(players, options);
  const turn: ChessSide = game.turn() === 'w' ? 0 : 1;
  return {
    ...s,
    start: game.fen(),
    fen: game.fen(),
    board: cellsOf(game),
    turn,
    check: game.inCheck(),
    deadline: deadlineFor(s.clocks, turn, s.turnStart),
  };
}

/**
 * `side` can't checkmate by any series of legal moves, so its opponent's flag
 * fall is a draw (FIDE 6.9). Only a bare king can't: a lone knight or bishop
 * can still mate if the other side has pieces to block its own king (the
 * cases where neither side can mate already end as insufficient material).
 */
function cannotMate(board: ChessCell[], side: ChessSide): boolean {
  return !board.some((p) => p && chessSide(p) === side && chessType(p) !== 'k');
}

const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

const deadlineFor = (clocks: [number, number] | null, turn: ChessSide, now: number) =>
  clocks ? now + clocks[turn] : null;

const spend = (s: ChessState, now: number) =>
  s.clocks &&
  (s.clocks.map((ms, i) => (i === s.turn ? Math.max(0, ms - (now - s.turnStart)) : ms)) as [number, number]);

/** Plays a legal move. */
function play(s: ChessState, move: { from: number; to: number; promo?: ChessPromotion }, now: number): ChessState {
  const game = replay(s);
  const done = game.move(fromUci(uci(move)));
  const history = [...s.history, uci(move)];
  cached = { history, game };
  const m = playOf(done);
  let winners: ChessSide[] | null = null;
  let end: ChessEnd | null = null;
  if (game.isCheckmate()) {
    winners = [s.turn];
    end = 'checkmate';
  } else if (game.isStalemate()) end = 'stalemate';
  else if (game.isInsufficientMaterial()) end = 'material';
  else if (game.isThreefoldRepetition()) end = 'repetition';
  else if (game.isDrawByFiftyMoves()) end = 'fifty';
  if (end && !winners) winners = [];
  const turn = (1 - s.turn) as ChessSide;
  const clocks = spend(s, now);
  return {
    ...s,
    fen: game.fen(),
    history,
    board: cellsOf(game),
    turn,
    moves: s.moves + 1,
    log: [...s.log, done.san],
    last: {
      from: m.from,
      to: m.to,
      capture: m.capture,
      taken: m.capture === null ? null : s.board[m.capture],
      castle: m.castle,
      promo: m.promo ?? null,
    },
    check: game.inCheck(),
    // Moving instead of answering turns the offer down.
    drawOffer: s.drawOffer === s.turn ? s.drawOffer : null,
    winners,
    end,
    clocks,
    turnStart: now,
    deadline: winners ? null : deadlineFor(clocks, turn, now),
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
    const now = Date.now();
    return {
      players: players.slice(0, 2),
      timer,
      hints: options?.hints !== false,
      start: CHESS_START_FEN,
      fen: CHESS_START_FEN,
      history: [],
      board: chessStartBoard(),
      turn: 0,
      moves: 0,
      log: [],
      last: null,
      check: false,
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
    if ('resign' in raw)
      return raw.resign === true ? { ok: true, move: { resign: true } } : fail(msg('Mossa non valida'));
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
    const { from, to, promo } = raw;
    if (!isCell(from) || !isCell(to) || (promo !== undefined && !['q', 'r', 'b', 'n'].includes(promo as string))) {
      return fail(msg('Mossa non valida'));
    }
    // Trying the move on the position is much faster than listing every legal move.
    const tryMove = (promotion?: string) => {
      try {
        return new Chess(s.fen).move({ from: chessCellName(from), to: chessCellName(to), promotion });
      } catch {
        return null;
      }
    };
    const done = tryMove(promo as string | undefined);
    // chess.js ignores the promotion when the move isn't one.
    if (done && (done.promotion ?? undefined) === promo)
      return { ok: true, move: { from, to, ...(done.promotion ? { promo: done.promotion as ChessPromotion } : {}) } };
    if (!promo && tryMove('q')) return fail(msg('Scegli il pezzo della promozione'));
    return fail(s.check ? msg('Devi parare lo scacco') : msg('Mossa non valida'));
  },

  applyMove(s, move, player) {
    const side = s.players.indexOf(player) as ChessSide;
    const now = Date.now();
    if ('resign' in move) {
      return {
        ...s,
        drawOffer: null,
        winners: [(1 - side) as ChessSide],
        end: 'resign',
        clocks: spend(s, now),
        turnStart: now,
        deadline: null,
      };
    }
    if ('draw' in move) {
      if (move.draw === 'offer') {
        const offeredAt = s.offeredAt.map((m, i) => (i === side ? s.moves : m)) as [number, number];
        return { ...s, drawOffer: side, offeredAt };
      }
      if (move.draw === 'decline') return { ...s, drawOffer: null };
      return {
        ...s,
        drawOffer: null,
        winners: [],
        end: 'agreement',
        clocks: spend(s, now),
        turnStart: now,
        deadline: null,
      };
    }
    return play(s, move, now);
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
    return {
      ...s,
      clocks,
      winners: draw ? [] : [other],
      end: draw ? 'timeDraw' : 'time',
      drawOffer: null,
      deadline: null,
      turnStart: now,
    };
  },
};

export interface ChessView extends Omit<ChessState, 'history' | 'start'> {
  /** Time left on each clock right now (ms). */
  clockLeft: [number, number] | null;
}

/** The state with the time left, as of `now` (the moves as cells aren't needed: `log` has them). */
export function chessView(s: ChessState, now = Date.now()): ChessView {
  const { history: _history, start: _start, ...rest } = s;
  const elapsed = s.winners ? 0 : Math.max(0, now - s.turnStart);
  return {
    ...rest,
    clockLeft:
      s.clocks && (s.clocks.map((ms, i) => (i === s.turn ? Math.max(0, ms - elapsed) : ms)) as [number, number]),
  };
}

/** Value of each piece in pawns, for the material count shown next to the players. */
export const CHESS_POINTS: Record<ChessPieceType, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

/** Material of `side`, in pawns. */
const material = (board: ChessCell[], side: ChessSide) =>
  board.reduce((sum, p) => sum + (p && chessSide(p) === side ? CHESS_POINTS[chessType(p)] : 0), 0);

/** The computer (Stockfish, in the client) accepts a draw when it isn't ahead in material. */
export const chessCpuAcceptsDraw = (s: Pick<ChessState, 'board'>, side: ChessSide) =>
  material(s.board, side) <= material(s.board, (1 - side) as ChessSide);
