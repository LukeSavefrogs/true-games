import type { MessageDescriptor } from '@lingui/core';
import { msg } from '@lingui/core/macro';
import {
  ADDED_AT,
  MEMORY_REVEAL_MS,
  RPS_REVEAL_MS,
  type GameId,
  type PlayerId,
  type RoomView,
  type SoloGameId,
  type BoardRentView,
} from '@veroplay/shared';
import {
  Bird,
  Blocks,
  BrickWall,
  Brain,
  Brush,
  ScrollText,
  ChessKnight,
  CircleDot,
  Club,
  Crown,
  Diamond,
  Dice5,
  Disc3,
  Dices,
  Flame,
  GalleryHorizontalEnd,
  Grid2x2,
  Grid3x3,
  GripHorizontal,
  Hammer,
  HandGrab,
  Landmark,
  Layers,
  LayoutGrid,
  Milestone,
  PencilLine,
  Puzzle,
  RectangleHorizontal,
  Scissors,
  Ship,
  Hash,
  Spade,
  Worm,
  type LucideIcon,
  ToyBrick,
} from 'lucide-react';
import type { ComponentType } from 'react';
import g2048Art from '../assets/games/2048.webp';
import fifteenArt from '../assets/games/fifteen.webp';
import blocksArt from '../assets/games/blocks.webp';
import blockPuzzleArt from '../assets/games/blockpuzzle.webp';
import brickBreakerArt from '../assets/games/brickbreaker.webp';
import airhockeyArt from '../assets/games/airhockey.webp';
import tennisArt from '../assets/games/tennis.webp';
import battleshipArt from '../assets/games/battleship.webp';
import boardrentArt from '../assets/games/boardrent.webp';
import briscolaArt from '../assets/games/briscola.webp';
import burracoArt from '../assets/games/burraco.webp';
import chessArt from '../assets/games/chess.webp';
import cribbageArt from '../assets/games/cribbage.webp';
import dominoArt from '../assets/games/domino.webp';
import drawpassArt from '../assets/games/drawpass.webp';
import paperSecretsArt from '../assets/games/papersecrets.webp';
import checkersArt from '../assets/games/checkers.webp';
import farkleArt from '../assets/games/farkle.webp';
import fivediceArt from '../assets/games/fivedice.webp';
import habaneroArt from '../assets/games/habanero.webp';
import line4Art from '../assets/games/line4.webp';
import hangmanArt from '../assets/games/hangman.webp';
import kabooArt from '../assets/games/kaboo.webp';
import ludoArt from '../assets/games/ludo.webp';
import moleArt from '../assets/games/mole.webp';
import memoryArt from '../assets/games/memory.webp';
import gooseArt from '../assets/games/goose.webp';
import rpsArt from '../assets/games/rps.webp';
import rubamazzoArt from '../assets/games/rubamazzo.webp';
import scartinoArt from '../assets/games/scartino.webp';
import scopaArt from '../assets/games/scopa.webp';
import solitaireArt from '../assets/games/solitaire.webp';
import snakeArt from '../assets/games/snake.webp';
import sudokuArt from '../assets/games/sudoku.webp';
import ticTacToeArt from '../assets/games/tictactoe.webp';
import { lazyGame } from './lazyGame';
import { HABANERO } from '../components/cards/timing';
import { GOOSE_STEP_MS } from './goose/timing';

// Game screens are downloaded only when opened (see lazyGame).
const Local2048 = lazyGame(() => import('./2048/Local2048').then((m) => m.Local2048));
const Rules2048 = lazyGame(() => import('./2048/Rules2048').then((m) => m.Rules2048));
const LocalFifteen = lazyGame(() => import('./fifteen/LocalFifteen').then((m) => m.LocalFifteen));
const RulesFifteen = lazyGame(() => import('./fifteen/RulesFifteen').then((m) => m.RulesFifteen));
const BlocksLocal = lazyGame(() => import('./blocks/BlocksLocal').then((m) => m.BlocksLocal));
const BlocksRules = lazyGame(() => import('./blocks/BlocksRules').then((m) => m.BlocksRules));
const BrickBreakerLocal = lazyGame(() => import('./brickbreaker/BrickBreakerLocal').then((m) => m.BrickBreakerLocal));
const BrickBreakerRules = lazyGame(() => import('./brickbreaker/BrickBreakerRules').then((m) => m.BrickBreakerRules));
const BlockPuzzleLocal = lazyGame(() => import('./blockpuzzle/BlockPuzzleLocal').then((m) => m.BlockPuzzleLocal));
const BlockPuzzleRules = lazyGame(() => import('./blockpuzzle/BlockPuzzleRules').then((m) => m.BlockPuzzleRules));
const LocalMole = lazyGame(() => import('./mole/LocalMole').then((m) => m.LocalMole));
const MoleOnline = lazyGame(() => import('./mole/MoleOnline').then((m) => m.MoleOnline));
const RulesMole = lazyGame(() => import('./mole/RulesMole').then((m) => m.RulesMole));
const AirHockeyLocal = lazyGame(() => import('./airhockey/AirHockeyLocal').then((m) => m.AirHockeyLocal));
const AirHockeyOnline = lazyGame(() => import('./airhockey/AirHockeyOnline').then((m) => m.AirHockeyOnline));
const AirHockeyRules = lazyGame(() => import('./airhockey/AirHockeyRules').then((m) => m.AirHockeyRules));
const BattleshipLocal = lazyGame(() => import('./battleship/BattleshipLocal').then((m) => m.BattleshipLocal));
const BattleshipOnline = lazyGame(() => import('./battleship/BattleshipOnline').then((m) => m.BattleshipOnline));
const BattleshipRules = lazyGame(() => import('./battleship/BattleshipRules').then((m) => m.BattleshipRules));
const BoardRentLocal = lazyGame(() => import('./boardrent/BoardRentLocal').then((m) => m.BoardRentLocal));
const BoardRentOnline = lazyGame(() => import('./boardrent/BoardRentOnline').then((m) => m.BoardRentOnline));
const BoardRentRules = lazyGame(() => import('./boardrent/BoardRentRules').then((m) => m.BoardRentRules));
const BriscolaLocal = lazyGame(() => import('./briscola/BriscolaLocal').then((m) => m.BriscolaLocal));
const BriscolaOnline = lazyGame(() => import('./briscola/BriscolaOnline').then((m) => m.BriscolaOnline));
const BriscolaRules = lazyGame(() => import('./briscola/BriscolaRules').then((m) => m.BriscolaRules));
const BurracoLocal = lazyGame(() => import('./burraco/BurracoLocal').then((m) => m.BurracoLocal));
const BurracoOnline = lazyGame(() => import('./burraco/BurracoOnline').then((m) => m.BurracoOnline));
const BurracoRules = lazyGame(() => import('./burraco/BurracoRules').then((m) => m.BurracoRules));
const ChessLocal = lazyGame(() => import('./chess/ChessLocal').then((m) => m.ChessLocal));
const ChessOnline = lazyGame(() => import('./chess/ChessOnline').then((m) => m.ChessOnline));
const ChessRules = lazyGame(() => import('./chess/ChessRules').then((m) => m.ChessRules));
const CribbageLocal = lazyGame(() => import('./cribbage/CribbageLocal').then((m) => m.CribbageLocal));
const CribbageOnline = lazyGame(() => import('./cribbage/CribbageOnline').then((m) => m.CribbageOnline));
const CribbageRules = lazyGame(() => import('./cribbage/CribbageRules').then((m) => m.CribbageRules));
const DominoLocal = lazyGame(() => import('./domino/DominoLocal').then((m) => m.DominoLocal));
const DominoOnline = lazyGame(() => import('./domino/DominoOnline').then((m) => m.DominoOnline));
const DominoRules = lazyGame(() => import('./domino/DominoRules').then((m) => m.DominoRules));
const DrawPassOnline = lazyGame(() => import('./drawpass/DrawPassOnline').then((m) => m.DrawPassOnline));
const DrawPassRules = lazyGame(() => import('./drawpass/DrawPassRules').then((m) => m.DrawPassRules));
const TennisLocal = lazyGame(() => import('./tennis/TennisLocal').then((m) => m.TennisLocal));
const TennisOnline = lazyGame(() => import('./tennis/TennisOnline').then((m) => m.TennisOnline));
const TennisRules = lazyGame(() => import('./tennis/TennisRules').then((m) => m.TennisRules));
const PaperSecretsOnline = lazyGame(() =>
  import('./papersecrets/PaperSecretsOnline').then((m) => m.PaperSecretsOnline),
);
const PaperSecretsRules = lazyGame(() => import('./papersecrets/PaperSecretsRules').then((m) => m.PaperSecretsRules));
const CheckersLocal = lazyGame(() => import('./checkers/CheckersLocal').then((m) => m.CheckersLocal));
const CheckersOnline = lazyGame(() => import('./checkers/CheckersOnline').then((m) => m.CheckersOnline));
const CheckersRules = lazyGame(() => import('./checkers/CheckersRules').then((m) => m.CheckersRules));
const FarkleLocal = lazyGame(() => import('./farkle/FarkleLocal').then((m) => m.FarkleLocal));
const FarkleOnline = lazyGame(() => import('./farkle/FarkleOnline').then((m) => m.FarkleOnline));
const FarkleRules = lazyGame(() => import('./farkle/FarkleRules').then((m) => m.FarkleRules));
const FiveDiceLocal = lazyGame(() => import('./fivedice/FiveDiceLocal').then((m) => m.FiveDiceLocal));
const FiveDiceOnline = lazyGame(() => import('./fivedice/FiveDiceOnline').then((m) => m.FiveDiceOnline));
const FiveDiceRules = lazyGame(() => import('./fivedice/FiveDiceRules').then((m) => m.FiveDiceRules));
const HabaneroLocal = lazyGame(() => import('./habanero/HabaneroLocal').then((m) => m.HabaneroLocal));
const HabaneroOnline = lazyGame(() => import('./habanero/HabaneroOnline').then((m) => m.HabaneroOnline));
const HabaneroRules = lazyGame(() => import('./habanero/HabaneroRules').then((m) => m.HabaneroRules));
const Line4Local = lazyGame(() => import('./line4/Line4Local').then((m) => m.Line4Local));
const Line4Online = lazyGame(() => import('./line4/Line4Online').then((m) => m.Line4Online));
const Line4Rules = lazyGame(() => import('./line4/Line4Rules').then((m) => m.Line4Rules));
const HangmanLocal = lazyGame(() => import('./hangman/HangmanLocal').then((m) => m.HangmanLocal));
const HangmanOnline = lazyGame(() => import('./hangman/HangmanOnline').then((m) => m.HangmanOnline));
const HangmanRules = lazyGame(() => import('./hangman/HangmanRules').then((m) => m.HangmanRules));
const KabooLocal = lazyGame(() => import('./kaboo/KabooLocal').then((m) => m.KabooLocal));
const KabooOnline = lazyGame(() => import('./kaboo/KabooOnline').then((m) => m.KabooOnline));
const KabooRules = lazyGame(() => import('./kaboo/KabooRules').then((m) => m.KabooRules));
const LudoLocal = lazyGame(() => import('./ludo/LudoLocal').then((m) => m.LudoLocal));
const LudoOnline = lazyGame(() => import('./ludo/LudoOnline').then((m) => m.LudoOnline));
const LudoRules = lazyGame(() => import('./ludo/LudoRules').then((m) => m.LudoRules));
const MemoryLocal = lazyGame(() => import('./memory/MemoryLocal').then((m) => m.MemoryLocal));
const MemoryOnline = lazyGame(() => import('./memory/MemoryOnline').then((m) => m.MemoryOnline));
const MemoryRules = lazyGame(() => import('./memory/MemoryRules').then((m) => m.MemoryRules));
const GooseLocal = lazyGame(() => import('./goose/GooseLocal').then((m) => m.GooseLocal));
const GooseOnline = lazyGame(() => import('./goose/GooseOnline').then((m) => m.GooseOnline));
const GooseRules = lazyGame(() => import('./goose/GooseRules').then((m) => m.GooseRules));
const RpsLocal = lazyGame(() => import('./rps/RpsLocal').then((m) => m.RpsLocal));
const RpsOnline = lazyGame(() => import('./rps/RpsOnline').then((m) => m.RpsOnline));
const RpsRules = lazyGame(() => import('./rps/RpsRules').then((m) => m.RpsRules));
const RubamazzoLocal = lazyGame(() => import('./rubamazzo/RubamazzoLocal').then((m) => m.RubamazzoLocal));
const RubamazzoOnline = lazyGame(() => import('./rubamazzo/RubamazzoOnline').then((m) => m.RubamazzoOnline));
const RubamazzoRules = lazyGame(() => import('./rubamazzo/RubamazzoRules').then((m) => m.RubamazzoRules));
const ScopaLocal = lazyGame(() => import('./scopa/ScopaLocal').then((m) => m.ScopaLocal));
const ScopaOnline = lazyGame(() => import('./scopa/ScopaOnline').then((m) => m.ScopaOnline));
const ScopaRules = lazyGame(() => import('./scopa/ScopaRules').then((m) => m.ScopaRules));
const ScartinoLocal = lazyGame(() => import('./scartino/ScartinoLocal').then((m) => m.ScartinoLocal));
const ScartinoOnline = lazyGame(() => import('./scartino/ScartinoOnline').then((m) => m.ScartinoOnline));
const ScartinoRules = lazyGame(() => import('./scartino/ScartinoRules').then((m) => m.ScartinoRules));
const SolitaireLocal = lazyGame(() => import('./solitaire/SolitaireLocal').then((m) => m.SolitaireLocal));
const SolitaireOnline = lazyGame(() => import('./solitaire/SolitaireOnline').then((m) => m.SolitaireOnline));
const SolitaireRules = lazyGame(() => import('./solitaire/SolitaireRules').then((m) => m.SolitaireRules));
const SnakeLocal = lazyGame(() => import('./snake/SnakeLocal').then((m) => m.SnakeLocal));
const SnakeRules = lazyGame(() => import('./snake/SnakeRules').then((m) => m.SnakeRules));
const SudokuLocal = lazyGame(() => import('./sudoku/SudokuLocal').then((m) => m.SudokuLocal));
const SudokuOnline = lazyGame(() => import('./sudoku/SudokuOnline').then((m) => m.SudokuOnline));
const SudokuRules = lazyGame(() => import('./sudoku/SudokuRules').then((m) => m.SudokuRules));
const TicTacToeLocal = lazyGame(() => import('./tictactoe/TicTacToeLocal').then((m) => m.TicTacToeLocal));
const TicTacToeOnline = lazyGame(() => import('./tictactoe/TicTacToeOnline').then((m) => m.TicTacToeOnline));
const TicTacToeRules = lazyGame(() => import('./tictactoe/TicTacToeRules').then((m) => m.TicTacToeRules));

/** `solo`: the only mode of single-player games, or a game alone in an online one (e.g. Solitaire). */
export type LocalMode = 'local' | 'cpu' | 'solo';

export interface OnlineGameProps {
  room: RoomView;
  /** null = spectator screen: no moves possible. */
  me: PlayerId | null;
  sendMove: (move: unknown) => void;
  /** Sends moves of real-time games, many a second, without waiting for replies. */
  streamMove?: (move: unknown) => void;
  /** Called with true while the last move is being shown: the end screen waits for it. */
  onBusy?: (busy: boolean) => void;
}

/** `name`, `tagline` and `players` are English keys: show them with `t()`. */
interface BaseGameUi {
  name: MessageDescriptor;
  icon: LucideIcon;
  /** Watercolor illustration (4:3), for the catalog and the game page. */
  art: string;
  tagline: MessageDescriptor;
  players: MessageDescriptor;
  /**
   * When the game was added to the platform (ISO date), for "Newest".
   * Read from git at build time, falling back to `ADDED_AT` (shared) when the
   * history isn't there (shallow clone, uncommitted game).
   */
  addedAt: string;
  /** Empty for a game played only in online rooms (no `Local` then). */
  localModes: LocalMode[];
  Local?: ComponentType<{ mode: LocalMode }>;
  /** Illustrated rules (goal, how to play, how to win), shown before and during the game. */
  Rules: ComponentType;
}

/** A game played in online rooms too (registered in `@veroplay/shared`). */
export interface OnlineGameUi extends BaseGameUi {
  id: GameId;
  solo?: false;
  Online: ComponentType<OnlineGameProps>;
  /**
   * How long the online end screen waits after the last move, so the game can
   * show it first (e.g. the reveal of the last round). For moves of different
   * lengths call `onBusy` instead.
   */
  endDelayMs?: number;
  /** How long the game lasted (ms), from its final state: shown on the end screen. */
  playedMs?: (state: unknown) => number | null;
}

/** A single-player game, only on the device: no rooms, results or points. */
export interface SoloGameUi extends BaseGameUi {
  id: SoloGameId;
  solo: true;
}

export type GameUi = OnlineGameUi | SoloGameUi;

type Entry<T> = T extends GameUi ? Omit<T, 'addedAt'> : never;

// Every new game must also be added here, with its UI.
const games: Entry<GameUi>[] = [
  {
    id: 'tictactoe',
    name: msg`Tic-Tac-Toe`,
    icon: Grid3x3,
    art: ticTacToeArt,
    tagline: msg`Three in a row and you win.`,
    players: msg`2 players`,
    localModes: ['local', 'cpu'],
    Local: TicTacToeLocal,
    Online: TicTacToeOnline,
    Rules: TicTacToeRules,
  },
  {
    id: 'ludo',
    name: msg`Ludo`,
    icon: Dices,
    art: ludoArt,
    tagline: msg`Roll the die and bring your pawns home.`,
    players: msg`2–4 players`,
    localModes: ['local', 'cpu'],
    Local: LudoLocal,
    Online: LudoOnline,
    Rules: LudoRules,
  },
  {
    id: 'rubamazzo',
    name: msg`Rubamazzo`,
    icon: HandGrab,
    art: rubamazzoArt,
    tagline: msg`Play the right card and steal the others’ piles.`,
    players: msg`2–4 players`,
    localModes: ['local', 'cpu'],
    Local: RubamazzoLocal,
    Online: RubamazzoOnline,
    Rules: RubamazzoRules,
  },
  {
    id: 'scopa',
    name: msg`Scopa`,
    icon: Layers,
    art: scopaArt,
    tagline: msg`Capture the cards on the table and sweep it clean.`,
    players: msg`2 or 4 players`,
    localModes: ['local', 'cpu'],
    Local: ScopaLocal,
    Online: ScopaOnline,
    Rules: ScopaRules,
  },
  {
    id: 'briscola',
    name: msg`Briscola`,
    icon: Spade,
    art: briscolaArt,
    tagline: msg`The classic with Italian cards: score over 60 points.`,
    players: msg`2 or 4 players (in pairs)`,
    localModes: ['local', 'cpu'],
    Local: BriscolaLocal,
    Online: BriscolaOnline,
    Rules: BriscolaRules,
  },
  {
    id: 'scartino',
    name: msg`Scartino`,
    icon: GalleryHorizontalEnd,
    art: scartinoArt,
    tagline: msg`Discard by colour or number and shout “Scartino!”.`,
    players: msg`2–6 players`,
    localModes: ['local', 'cpu'],
    Local: ScartinoLocal,
    Online: ScartinoOnline,
    Rules: ScartinoRules,
  },
  {
    id: 'hangman',
    name: msg`Hangman`,
    icon: PencilLine,
    art: hangmanArt,
    tagline: msg`Guess the word before the little man is complete.`,
    players: msg`2 players`,
    localModes: ['cpu'],
    Local: HangmanLocal,
    Online: HangmanOnline,
    Rules: HangmanRules,
  },
  {
    id: 'kaboo',
    name: msg`Change!`,
    icon: Brain,
    art: kabooArt,
    tagline: msg`Remember your face-down cards and shout “Change!” with the lowest total.`,
    players: msg`2–4 players`,
    localModes: ['cpu'],
    Local: KabooLocal,
    Online: KabooOnline,
    Rules: KabooRules,
  },
  {
    id: 'rps',
    name: msg`Rock, Paper, Scissors`,
    icon: Scissors,
    art: rpsArt,
    tagline: msg`Lightning duel: choose in secret and see who wins.`,
    players: msg`2 players`,
    localModes: ['cpu'],
    Local: RpsLocal,
    Online: RpsOnline,
    Rules: RpsRules,
    endDelayMs: RPS_REVEAL_MS,
  },
  {
    id: 'line4',
    name: msg`Line 4`,
    icon: CircleDot,
    art: line4Art,
    tagline: msg`Drop the discs and line up four of them.`,
    players: msg`2 players`,
    localModes: ['local', 'cpu'],
    Local: Line4Local,
    Online: Line4Online,
    Rules: Line4Rules,
  },
  {
    id: 'battleship',
    name: msg`Battleship`,
    icon: Ship,
    art: battleshipArt,
    tagline: msg`Deploy your fleet among the islands and sink the enemy's.`,
    players: msg`2 players`,
    localModes: ['cpu'],
    Local: BattleshipLocal,
    Online: BattleshipOnline,
    Rules: BattleshipRules,
  },
  {
    id: 'memory',
    name: msg`At a Glance`,
    icon: LayoutGrid,
    art: memoryArt,
    tagline: msg`Turn two cards at a time and find more pairs than your opponent.`,
    players: msg`2 players`,
    localModes: ['local', 'cpu'],
    Local: MemoryLocal,
    Online: MemoryOnline,
    Rules: MemoryRules,
    // The last pair is shown before the end screen.
    endDelayMs: MEMORY_REVEAL_MS,
  },
  {
    id: 'airhockey',
    name: msg`Air Hockey`,
    icon: Disc3,
    art: airhockeyArt,
    tagline: msg`A lightning real-time duel: shoot hard and guard your goal.`,
    players: msg`2 players`,
    localModes: ['cpu'],
    Local: AirHockeyLocal,
    Online: AirHockeyOnline,
    Rules: AirHockeyRules,
  },
  {
    id: 'tennis',
    name: msg`Tennis`,
    icon: RectangleHorizontal,
    art: tennisArt,
    tagline: msg`Two paddles, a ball that gets faster and faster, and power-ups to grab.`,
    players: msg`2 players`,
    localModes: ['local', 'cpu'],
    Local: TennisLocal,
    Online: TennisOnline,
    Rules: TennisRules,
  },
  {
    id: 'farkle',
    name: msg`Farkle`,
    icon: Dice5,
    art: farkleArt,
    tagline: msg`Roll six dice, set the points aside and know when to stop.`,
    players: msg`2–4 players`,
    localModes: ['local', 'cpu'],
    Local: FarkleLocal,
    Online: FarkleOnline,
    Rules: FarkleRules,
  },
  {
    id: 'fivedice',
    name: msg`5 Dice`,
    icon: Dices,
    art: fivediceArt,
    tagline: msg`Five dice, three rolls and thirteen boxes: the highest score wins.`,
    players: msg`2–4 players`,
    localModes: ['cpu'],
    Local: FiveDiceLocal,
    Online: FiveDiceOnline,
    Rules: FiveDiceRules,
  },
  {
    id: 'habanero',
    name: msg`Habanero`,
    icon: Flame,
    art: habaneroArt,
    tagline: msg`Play your cards, draw, and don't get left with the chili in your mouth.`,
    players: msg`2–6 players`,
    localModes: ['cpu'],
    Local: HabaneroLocal,
    Online: HabaneroOnline,
    Rules: HabaneroRules,
    endDelayMs: HABANERO.shoutMs,
  },
  {
    id: 'solitaire',
    name: msg`Solitaire`,
    icon: Club,
    art: solitaireArt,
    tagline: msg`Same deck, same time: who completes the 4 foundations first?`,
    players: msg`1 or 2 players`,
    localModes: ['solo', 'cpu'],
    Local: SolitaireLocal,
    Online: SolitaireOnline,
    Rules: SolitaireRules,
  },
  {
    id: 'checkers',
    name: msg`Italian Checkers`,
    icon: Crown,
    art: checkersArt,
    tagline: msg`Move diagonally, capture the opponent's men and get crowned.`,
    players: msg`2 players`,
    localModes: ['local', 'cpu'],
    Local: CheckersLocal,
    Online: CheckersOnline,
    Rules: CheckersRules,
  },
  {
    id: 'burraco',
    name: msg`Burraco`,
    icon: Diamond,
    art: burracoArt,
    tagline: msg`Lay down runs and sets, make burraco and close with the pozzetto.`,
    players: msg`2–4 players`,
    localModes: ['cpu'],
    Local: BurracoLocal,
    Online: BurracoOnline,
    Rules: BurracoRules,
  },
  {
    id: 'chess',
    name: msg`Chess`,
    icon: ChessKnight,
    art: chessArt,
    tagline: msg`Castling, en passant and promotion: checkmate the opponent's king.`,
    players: msg`2 players`,
    localModes: ['local', 'cpu'],
    Local: ChessLocal,
    Online: ChessOnline,
    Rules: ChessRules,
  },
  {
    id: 'goose',
    name: msg`Game of the Goose`,
    icon: Bird,
    art: gooseArt,
    tagline: msg`Roll the dice, climb the ladders and be the first to reach square 63.`,
    players: msg`2–4 players`,
    localModes: ['local', 'cpu'],
    Local: GooseLocal,
    Online: GooseOnline,
    Rules: GooseRules,
    // The winning pawn walks to the goal before the end screen.
    // The pawn glides onto the finish.
    endDelayMs: GOOSE_STEP_MS,
  },
  {
    id: 'boardrent',
    name: msg`Board Rent`,
    icon: Landmark,
    art: boardrentArt,
    tagline: msg`Buy properties, build hotels and bankrupt the others.`,
    players: msg`2–6 players`,
    localModes: ['cpu'],
    Local: BoardRentLocal,
    Online: BoardRentOnline,
    Rules: BoardRentRules,
    // The last roll is shown before the end screen.
    playedMs: (state) => (state as BoardRentView).playedMs,
  },
  {
    id: 'snake',
    solo: true,
    name: msg`Snake`,
    icon: Worm,
    art: snakeArt,
    tagline: msg`Guide the snake, eat the fruit and beat your record.`,
    players: msg`1 player`,
    localModes: ['solo'],
    Local: SnakeLocal,
    Rules: SnakeRules,
  },
  {
    id: 'sudoku',
    name: msg`Sudoku`,
    icon: Hash,
    art: sudokuArt,
    tagline: msg`Fill the grid with the numbers 1 to 9, with no repeats.`,
    players: msg`1 or 2 players`,
    localModes: ['solo'],
    Local: SudokuLocal,
    Online: SudokuOnline,
    Rules: SudokuRules,
  },
  {
    id: '2048',
    solo: true,
    name: msg`2048`,
    icon: Grid2x2,
    art: g2048Art,
    tagline: msg`Slide the tiles, merge equal ones and reach 2048.`,
    players: msg`1 player`,
    localModes: ['solo'],
    Local: Local2048,
    Rules: Rules2048,
  },
  {
    id: 'fifteen',
    solo: true,
    name: msg`15 Puzzle`,
    icon: Puzzle,
    art: fifteenArt,
    tagline: msg`Slide the tiles and put them back in order from 1 to 15.`,
    players: msg`1 player`,
    localModes: ['solo'],
    Local: LocalFifteen,
    Rules: RulesFifteen,
  },
  {
    id: 'blocks',
    solo: true,
    name: msg`Block Rain`,
    icon: Blocks,
    art: blocksArt,
    tagline: msg`Fit the falling blocks together, complete lines and beat your record.`,
    players: msg`1 player`,
    localModes: ['solo'],
    Local: BlocksLocal,
    Rules: BlocksRules,
  },
  {
    id: 'blockpuzzle',
    solo: true,
    name: msg`Block Puzzle`,
    icon: ToyBrick,
    art: blockPuzzleArt,
    tagline: msg`Place the wooden blocks, fill rows and columns and beat your record.`,
    players: msg`1 player`,
    localModes: ['solo'],
    Local: BlockPuzzleLocal,
    Rules: BlockPuzzleRules,
  },
  {
    id: 'brickbreaker',
    solo: true,
    name: msg`Brick Breaker`,
    icon: BrickWall,
    art: brickBreakerArt,
    tagline: msg`Bounce the ball, break every brick and catch the power-ups.`,
    players: msg`1 player`,
    localModes: ['solo'],
    Local: BrickBreakerLocal,
    Rules: BrickBreakerRules,
  },
  {
    id: 'mole',
    name: msg`Catch the Mole`,
    icon: Hammer,
    art: moleArt,
    tagline: msg`Bonk the moles popping out of their holes, but not the bunny.`,
    players: msg`1 or 2 players`,
    localModes: ['solo', 'local'],
    Local: LocalMole,
    Online: MoleOnline,
    Rules: RulesMole,
  },
  {
    id: 'domino',
    name: msg`Dominoes`,
    icon: GripHorizontal,
    art: dominoArt,
    tagline: msg`Match the numbers on the tiles and be the first to run out.`,
    players: msg`2 or 4 players`,
    localModes: ['cpu'],
    Local: DominoLocal,
    Online: DominoOnline,
    Rules: DominoRules,
  },
  {
    id: 'cribbage',
    name: msg`Cribbage`,
    icon: Milestone,
    art: cribbageArt,
    tagline: msg`Count 15s, pairs and runs, and move your pegs to the last hole first.`,
    players: msg`2 players`,
    localModes: ['cpu'],
    Local: CribbageLocal,
    Online: CribbageOnline,
    Rules: CribbageRules,
  },
  {
    id: 'drawpass',
    name: msg`DrawPass`,
    icon: Brush,
    art: drawpassArt,
    tagline: msg`Write, draw, guess: the telephone game with a paintbrush.`,
    players: msg`2–10 players`,
    localModes: [],
    Online: DrawPassOnline,
    Rules: DrawPassRules,
  },
  {
    id: 'papersecrets',
    name: msg`Paper Secrets`,
    icon: ScrollText,
    art: paperSecretsArt,
    tagline: msg`Answer, fold the sheet and pass it on: at the end you read absurd stories.`,
    players: msg`2–10 players`,
    localModes: [],
    Online: PaperSecretsOnline,
    Rules: PaperSecretsRules,
  },
];

// Not defined outside Vite builds (e.g. in tests).
const gitDates = typeof __GAME_ADDED_AT__ === 'undefined' ? {} : __GAME_ADDED_AT__;

export const gameList = games.map((g) => ({ ...g, addedAt: gitDates[g.id] ?? ADDED_AT[g.id] }) as GameUi);

/** Games that can be played online (rooms, invites, leaderboard). */
export const onlineGameList = gameList.filter((g): g is OnlineGameUi => !g.solo);

export const findGame = (id: string | undefined) => gameList.find((g) => g.id === id);

export const findOnlineGame = (id: string | undefined) => onlineGameList.find((g) => g.id === id);
