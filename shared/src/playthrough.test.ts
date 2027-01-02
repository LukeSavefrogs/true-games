/*
 * Plays whole games with the CPUs, checking every move with the rules
 * (as the server does) and that no card is lost or duplicated.
 */
import * as fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PlayerId, TurnBasedGame } from './game';
import { tennis, tennisAdvance, tennisCpuAim, tennisCpuInit, type TennisLevel } from './games/tennis';
import { airhockey, airHockeyCpuAim, airHockeyCpuInit, type AirHockeyLevel } from './games/airhockey';
import {
  battleship,
  battleshipCpuShot,
  battleshipView,
  type BattleshipLevel,
  type BattleshipState,
} from './games/battleship';
import { boardrent, boardRentCpuMove, type BoardRentState } from './games/boardrent';
import { Chess } from 'chess.js';
import { chess, chessCell, type ChessState } from './games/chess';
import { checkers, checkersCpuMove, type CheckersState } from './games/checkers';
import { briscola, briscolaCpuMove, briscolaView, type BriscolaState } from './games/briscola';
import { cribbage, CRIBBAGE_HAND, cribbageCpuMove, cribbageView, type CribbageState } from './games/cribbage';
import { domino, dominoCpuMove, dominoView, type DominoState } from './games/domino';
import { drawpass, drawPassView, sketchDrawer, type DrawPassState, type SketchState } from './games/drawpass';
import { papersecrets, paperSecretsView, type PaperSecretsState } from './games/papersecrets';
import { farkle, farkleCpuMove, type FarkleLevel, type FarkleState } from './games/farkle';
import { fivedice, fiveDiceCpuMove, type FiveDiceLevel, type FiveDiceState } from './games/fivedice';
import {
  habanero,
  habaneroCpuDiscard,
  habaneroCpuMove,
  type HabaneroLevel,
  type HabaneroState,
} from './games/habanero';
import { kaboo, kabooCpuMove, type KabooState } from './games/kaboo';
import { line4, line4CpuMove, type Line4State } from './games/line4';
import { ludo, ludoCpuMove, type LudoState } from './games/ludo';
import { goose, gooseCpuMove, type GooseState } from './games/goose';
import { mole, type MoleDuelState } from './games/mole';
import { memory, memoryCpuMove, memoryView, type MemoryState } from './games/memory';
import { rubamazzo, rubamazzoCpuMove, type RubamazzoState, type RubamazzoView } from './games/rubamazzo';
import { scartino, scartinoCpuMove, scartinoView, type ScartinoState } from './games/scartino';
import { scopa, scopaCpuMove, scopaView, type ScopaState } from './games/scopa';
import { tictactoe, ticTacToeCpuMove, type TicTacToeState } from './games/tictactoe';
import { seededRng } from './random';

interface Case<S> {
  game: TurnBasedGame<S, unknown>;
  players: number[];
  options?: Record<string, boolean | string>[];
  cpu(s: S, player: PlayerId): unknown;
  /** Who moves next when it's nobody's turn because several players have to move. */
  anyone?(s: S): PlayerId | null;
  /** Total number of cards, checked after every move. */
  cards?(s: S): number;
  total?: number;
}

const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);

function playOut<S>(c: Case<S>, players: PlayerId[], options?: Record<string, boolean | string>) {
  let s = c.game.setup(players, options);
  for (let moves = 0; moves < 20_000; moves++) {
    const result = c.game.result(s);
    if (result) return { s, result, moves };
    const player = c.game.currentPlayer(s) ?? c.anyone?.(s) ?? null;
    // Nobody's turn (e.g. everyone looking at their cards): the time limit passes.
    const at = c.game.deadline?.(s) ?? null;
    if (player === null && at !== null) {
      s = c.game.expire!(s, at);
      continue;
    }
    expect(player).not.toBeNull();
    const check = c.game.checkMove(s, c.cpu(s, player!), player!);
    if (!check.ok) throw new Error(`${c.game.id}: CPU move rejected: ${check.error}`);
    s = c.game.applyMove(s, check.move, player!);
    if (c.cards) expect(c.cards(s)).toBe(c.total);
  }
  throw new Error(`${c.game.id}: the game did not end`);
}

const cases = [
  {
    game: tictactoe,
    players: [2],
    cpu: (s: TicTacToeState) => ({ cell: ticTacToeCpuMove(s.board, s.turn, 0.5) }),
  } satisfies Case<TicTacToeState>,
  {
    game: ludo,
    players: [2, 3, 4],
    cpu: (s: LudoState) => ludoCpuMove(s),
  } satisfies Case<LudoState>,
  {
    game: rubamazzo,
    players: [2, 3, 4],
    options: [{}, { mustSteal: false, mustTake: false, ownPile: true, redealTable: true }],
    cpu: (s: RubamazzoState, p: PlayerId) => rubamazzoCpuMove(rubamazzo.playerView!(s, p) as RubamazzoView),
    cards: (s: RubamazzoState) => s.deck.length + s.table.length + s.hands.flat().length + s.piles.flat().length,
    total: 40,
  } satisfies Case<RubamazzoState>,
  {
    game: scopa,
    players: [2, 4],
    options: [{}, { aceTakesAll: true, aceScopa: true, napola: true, optionalCapture: true }],
    cpu: (s: ScopaState, p: PlayerId) => scopaCpuMove(scopaView(s, p)),
    cards: (s: ScopaState) => s.deck.length + s.table.length + s.hands.flat().length + s.captures.flat().length,
    total: 40,
  } satisfies Case<ScopaState>,
  {
    game: briscola,
    players: [2, 4],
    options: [{}, { showPoints: true }],
    cpu: (s: BriscolaState, p: PlayerId) => ({ card: briscolaCpuMove(briscolaView(s, p)) }),
    cards: (s: BriscolaState) => s.deck.length + s.table.length + s.hands.flat().length + s.taken.flat().length,
    total: 40,
  } satisfies Case<BriscolaState>,
  {
    game: scartino,
    players: [2, 4, 6],
    options: [{}, { freeDraw: true, stacking: true, twinCard: true, specialFinish: true }],
    cpu: (s: ScartinoState, p: PlayerId) => scartinoCpuMove(scartinoView(s, p)),
    cards: (s: ScartinoState) => s.deck.length + s.discard.length + s.hands.flat().length,
    total: 108,
  } satisfies Case<ScartinoState>,
  {
    game: kaboo,
    players: [2, 3, 4],
    options: [{}, { length: '50' }, { king: 'none' }],
    cpu: (s: KabooState, p: PlayerId) => kabooCpuMove(s, p, s.hand % 2 ? 'easy' : 'hard'),
    cards: (s: KabooState) =>
      s.deck.length + s.discard.length + s.slots.flat().filter(Boolean).length + (s.drawn ? 1 : 0),
    total: 54,
  } satisfies Case<KabooState>,
  {
    game: line4,
    players: [2],
    options: [{}, { mode: 'big', size: '8x7' }, { mode: 'big', size: '9x7' }, { mode: 'remove' }],
    cpu: (s: Line4State) => ({ col: line4CpuMove(s, 2, 0.3) }),
  } satisfies Case<Line4State>,
  {
    game: battleship,
    players: [2],
    // With a timer the CPU fleets are placed when the placement time runs out.
    options: [
      { timer: 'turn15' },
      { timer: 'turn15', map: 'archipelago', extraShot: false },
      { timer: 'turn30', map: 'strait', hideSizes: true },
      { timer: 'turn15', map: 'atoll' },
      { timer: 'turn15', map: 'island' },
    ],
    cpu: (s: BattleshipState, p: PlayerId) => {
      const me = s.players.indexOf(p);
      const levels: BattleshipLevel[] = ['easy', 'medium', 'hard'];
      return {
        fire: battleshipCpuShot(battleshipView(s, p).seas[1 - me], s.land, levels[(me + s.shots[0].length) % 3]),
      };
    },
  } satisfies Case<BattleshipState>,
  {
    game: memory,
    players: [2],
    options: [{}, { size: '6x6', turns: 'alternate' }, { size: '8x6' }],
    // Without memory: it turns cards it hasn't tried yet, at random.
    cpu: (s: MemoryState) => ({ cell: memoryCpuMove(memoryView(s), new Map()) }),
  } satisfies Case<MemoryState>,
  {
    game: cribbage,
    players: [2],
    options: [{}, { target: '61', timer: '15' }],
    cpu: (s: CribbageState, p: PlayerId) => cribbageCpuMove(cribbageView(s, p), s.players.indexOf(p) ? 'easy' : 'hard'),
    // Both choose for the crib; the pauses and the counts pass by themselves.
    anyone: (s: CribbageState) =>
      s.phase === 'discard' ? s.players[s.hands.findIndex((h) => h.length === CRIBBAGE_HAND)] : null,
    cards: (s: CribbageState) => s.deck.length + s.hands.flat().length + s.crib.length + (s.starter ? 1 : 0),
    total: 52,
  } satisfies Case<CribbageState>,
  {
    game: domino,
    players: [2, 4],
    options: [{ length: 'single' }, { length: '100' }, { length: '50', teams: 'all' }],
    cpu: (s: DominoState, p: PlayerId) => dominoCpuMove(dominoView(s, p)),
    // The tiles of a hand are all in the hands, the stock or the line.
    cards: (s: DominoState) =>
      s.stock.length + s.hands.flat().length + (s.center ? 1 : 0) + s.left.length + s.right.length,
    total: 28,
  } satisfies Case<DominoState>,
  {
    game: drawpass as unknown as TurnBasedGame<DrawPassState, unknown>,
    players: [2, 3, 4, 10],
    options: [{ turns: '4' }, { turns: '6' }, { phrases: 'game' }],
    cpu: (s: DrawPassState) =>
      s.phase === 'reveal'
        ? { nav: 'next' }
        : drawPassView(s, null).kind === 'text'
          ? { turn: s.turn, text: 'un gatto' }
          : { turn: s.turn, strokes: [{ c: 1, w: 0, p: [0, 0] }] },
    // Everyone sends in order, then the host shows the albums.
    anyone: (s: DrawPassState) => s.players[s.phase === 'reveal' ? s.host : drawPassView(s, null).ready.indexOf(false)],
  } satisfies Case<DrawPassState>,
  {
    game: drawpass as unknown as TurnBasedGame<DrawPassState, unknown>,
    players: [3, 4, 10],
    options: [{ mode: 'macaron' }],
    cpu: (s: DrawPassState) =>
      s.phase === 'reveal'
        ? { nav: 'next' }
        : drawPassView(s, null).kind === 'text'
          ? { turn: s.turn, text: 'un gatto' }
          : { turn: s.turn, strokes: [{ c: 1, w: 0, p: [0, 0] }] },
    // The time to look at the drawing passes by itself.
    anyone: (s: DrawPassState) =>
      s.looking ? null : s.players[s.phase === 'reveal' ? s.host : drawPassView(s, null).ready.indexOf(false)],
  } satisfies Case<DrawPassState>,
  {
    game: drawpass as unknown as TurnBasedGame<SketchState, unknown>,
    players: [2, 3, 10],
    options: [
      { mode: 'guess', rounds: '2' },
      { mode: 'guess', rounds: '5', words: 'gnomo, zattera, sasso' },
    ],
    cpu: (s: SketchState) => (s.phase === 'choose' ? { turn: s.turn, pick: 2 } : { turn: s.turn, guess: s.word }),
    // Everyone guesses in order; the recap ends by itself.
    anyone: (s: SketchState) =>
      s.phase === 'choose'
        ? s.players[sketchDrawer(s)]
        : s.phase === 'draw'
          ? s.players[s.gained.findIndex((g, i) => g === null && i !== sketchDrawer(s))]
          : null,
  } satisfies Case<SketchState>,
  {
    game: papersecrets,
    players: [2, 3, 10],
    options: [{ rounds: '1' }, { rounds: '3' }],
    cpu: (s: PaperSecretsState) =>
      s.phase === 'reveal'
        ? { nav: 'next', round: s.round, shown: s.shown }
        : { round: s.round, step: s.step, text: 'un gatto' },
    // Everyone answers in order, then the host unfolds the sheets.
    anyone: (s: PaperSecretsState) =>
      s.players[s.phase === 'reveal' ? s.host : paperSecretsView(s, null).ready.indexOf(false)],
  } satisfies Case<PaperSecretsState>,
  {
    game: farkle,
    players: [2, 3, 4],
    options: [{}, { mode: 'classic' }, { timer: 'turn20' }, { combos: 'basic' }],
    cpu: (s: FarkleState) => farkleCpuMove(s, (['easy', 'medium', 'hard'] as FarkleLevel[])[s.turn % 3]),
  } satisfies Case<FarkleState>,
  {
    game: fivedice,
    players: [2, 3, 4],
    cpu: (s: FiveDiceState) => fiveDiceCpuMove(s, (['easy', 'medium', 'hard'] as FiveDiceLevel[])[s.turn % 3]),
  } satisfies Case<FiveDiceState>,
  {
    game: habanero,
    players: [2, 3, 4, 5, 6],
    options: [{}, { timer: '20' }],
    // Nobody answers with a Spit here: the time to answer runs out.
    cpu(s: HabaneroState, p: PlayerId) {
      const level = (['easy', 'medium', 'hard'] as HabaneroLevel[])[s.turn % 3];
      return habaneroCpuDiscard(s, p, level) ?? habaneroCpuMove(s, p, level);
    },
    anyone: (s: HabaneroState) => (s.phase === 'discard' ? s.players[s.discarding![0]] : null),
  } satisfies Case<HabaneroState>,
  {
    game: checkers,
    players: [2],
    options: [{}, { capture: 'free' }, { menTakeKings: true }, { timer: 'turn30' }],
    cpu: (s: CheckersState) => ({ path: checkersCpuMove(s, s.turn ? 1 : 3, 0.2) }),
  } satisfies Case<CheckersState>,
  {
    game: chess,
    players: [2],
    options: [{}, { hints: false }, { timer: 'blitz3' }],
    // The computer is Stockfish, in the client: here random legal moves.
    cpu: (s: ChessState) => {
      const game = new Chess(s.fen);
      const sans = game.moves();
      const m = game.move(sans[Math.floor(Math.random() * sans.length)]);
      return { from: chessCell(m.from), to: chessCell(m.to), ...(m.promotion ? { promo: m.promotion as 'q' } : {}) };
    },
  } satisfies Case<ChessState>,
  {
    game: goose,
    players: [2, 3, 4],
    cpu: () => gooseCpuMove(),
  } satisfies Case<GooseState>,
  {
    game: boardrent,
    players: [2, 3, 6],
    options: [
      {},
      { building: 'landing', bankruptcy: 'bank', theme: 'sweets' },
      { theme: 'arcade' },
      { theme: 'japan' },
      { theme: 'forest' },
      { theme: 'italy' },
    ],
    cpu: (s: BoardRentState, p: PlayerId) => boardRentCpuMove(s, p),
    // Auctions: the next one who can still bid.
    anyone: (s: BoardRentState) =>
      s.auction ? s.players[s.auction.active.findIndex((on, i) => on && i !== s.auction!.bidder)] : null,
  } satisfies Case<BoardRentState>,
  {
    // Nobody's turn: the duel runs on its deadlines (taps are in mole.test.ts) and ends in a draw.
    game: mole,
    players: [2],
    options: [{ level: 'easy' }, { level: 'hard' }],
    cpu: () => ({ hole: 0, id: null }),
  } satisfies Case<MoleDuelState>,
] as Case<unknown>[];

afterEach(() => {
  vi.restoreAllMocks();
});

describe.each(cases.map((c) => [c.game.id, c] as const))('%s played to the end', (_, c) => {
  for (const n of c.players) {
    for (const options of c.options ?? [{}]) {
      it(`with ${n} players and ${JSON.stringify(options)}`, () => {
        // Each run plays with Math.random seeded: a failure names a seed
        // that replays the same game.
        fc.assert(
          fc.property(fc.integer(), (seed) => {
            vi.spyOn(Math, 'random').mockImplementation(seededRng(seed));
            const players = ids(n);
            const { result } = playOut(c, players, options);
            for (const w of result.winners) expect(players).toContain(w);
            // In any order: some games draw it.
            expect(c.game.participants(c.game.setup(players, options)).slice().sort()).toEqual(players);
          }),
          { numRuns: 5 },
        );
      });
    }
  }
});

// Real time: two computers play each other, frame by frame, as on a device.
describe('airhockey played to the end', () => {
  it.each<[AirHockeyLevel, AirHockeyLevel]>([
    ['hard', 'easy'],
    ['medium', 'medium'],
  ])('%s against %s', (a, b) => {
    for (let round = 0; round < 3; round++) {
      let s = airhockey.setup(['p0', 'p1'], { goals: '5', table: 'random' });
      const cpus = [airHockeyCpuInit(), airHockeyCpuInit()];
      const levels = [a, b];
      const dt = 1 / 60;
      for (let frame = 0; frame < 60 * 60 * 20 && !airhockey.result(s); frame++) {
        const now = s.at + dt * 1000;
        for (const seat of [0, 1]) s = airHockeyCpuAim(s, seat, levels[seat], cpus[seat], now, dt);
        s = airhockey.expire!(s, now);
      }
      expect(airhockey.result(s)?.winners).toHaveLength(1);
      expect(Math.max(...s.score)).toBe(5);
    }
  });
});

describe('tennis played to the end', () => {
  it.each<[TennisLevel, TennisLevel]>([
    ['medium', 'easy'],
    ['hard', 'medium'],
  ])('%s beats %s most of the time', (strong, weak) => {
    const dt = 1 / 60;
    const rounds = 30;
    let won = 0;
    for (let round = 0; round < rounds; round++) {
      const rng = seededRng(round);
      const extras = round % 2 === 0;
      let s = tennis.setup(['p0', 'p1'], { points: '5', powers: extras, obstacles: extras });
      // Each one plays from both ends.
      const levels = round % 4 < 2 ? [strong, weak] : [weak, strong];
      const cpus = [tennisCpuInit(), tennisCpuInit()];
      for (let frame = 0; frame < 60 * 60 * 20 && !tennis.result(s); frame++) {
        for (const seat of [0, 1]) s = tennisCpuAim(s, seat, levels[seat], cpus[seat], dt, rng);
        s = tennisAdvance(s, s.at + dt * 1000, true, rng);
      }
      expect(Math.max(...s.score)).toBe(5);
      if (levels[s.winner!] === strong) won++;
    }
    expect(won).toBeGreaterThan(rounds * 0.6);
  });
});
