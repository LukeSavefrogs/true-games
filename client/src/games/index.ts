import type { MessageDescriptor } from '@lingui/core';
import { msg } from '@lingui/core/macro';
import { ADDED_AT, MEMORY_REVEAL_MS, RPS_REVEAL_MS, type GameId, type PlayerId, type RoomView, type SoloGameId } from '@veroplay/shared';
import { Bird, Brain, ChessKnight, CircleDot, Club, Crown, Diamond, Dice5, Disc3, Dices, GalleryHorizontalEnd, Grid2x2, Grid3x3, GripHorizontal, HandGrab, Layers, LayoutGrid, PencilLine, Puzzle, Scissors, Ship, Hash, Spade, Worm, type LucideIcon } from 'lucide-react';
import type { ComponentType } from 'react';
import g2048Art from '../assets/games/2048.webp';
import fifteenArt from '../assets/games/fifteen.webp';
import airhockeyArt from '../assets/games/airhockey.webp';
import battleshipArt from '../assets/games/battleship.webp';
import briscolaArt from '../assets/games/briscola.webp';
import burracoArt from '../assets/games/burraco.webp';
import chessArt from '../assets/games/chess.webp';
import dominoArt from '../assets/games/domino.webp';
import damaArt from '../assets/games/dama.webp';
import farkleArt from '../assets/games/farkle.webp';
import fivediceArt from '../assets/games/fivedice.webp';
import forza4Art from '../assets/games/forza4.webp';
import hangmanArt from '../assets/games/hangman.webp';
import kabooArt from '../assets/games/kaboo.webp';
import ludoArt from '../assets/games/ludo.webp';
import memoryArt from '../assets/games/memory.webp';
import ocaArt from '../assets/games/oca.webp';
import rpsArt from '../assets/games/rps.webp';
import rubamazzoArt from '../assets/games/rubamazzo.webp';
import scartinoArt from '../assets/games/scartino.webp';
import scopaArt from '../assets/games/scopa.webp';
import solitaireArt from '../assets/games/solitaire.webp';
import snakeArt from '../assets/games/snake.webp';
import sudokuArt from '../assets/games/sudoku.webp';
import trisArt from '../assets/games/tris.webp';
import { Local2048 } from './2048/Local2048';
import { Rules2048 } from './2048/Rules2048';
import { LocalFifteen } from './fifteen/LocalFifteen';
import { RulesFifteen } from './fifteen/RulesFifteen';
import { AirHockeyLocal } from './airhockey/AirHockeyLocal';
import { AirHockeyOnline } from './airhockey/AirHockeyOnline';
import { AirHockeyRules } from './airhockey/AirHockeyRules';
import { BattleshipLocal } from './battleship/BattleshipLocal';
import { BattleshipOnline } from './battleship/BattleshipOnline';
import { BattleshipRules } from './battleship/BattleshipRules';
import { BriscolaLocal } from './briscola/BriscolaLocal';
import { BriscolaOnline } from './briscola/BriscolaOnline';
import { BriscolaRules } from './briscola/BriscolaRules';
import { BurracoLocal } from './burraco/BurracoLocal';
import { BurracoOnline } from './burraco/BurracoOnline';
import { BurracoRules } from './burraco/BurracoRules';
import { ChessLocal } from './chess/ChessLocal';
import { ChessOnline } from './chess/ChessOnline';
import { ChessRules } from './chess/ChessRules';
import { DominoLocal } from './domino/DominoLocal';
import { DominoOnline } from './domino/DominoOnline';
import { DominoRules } from './domino/DominoRules';
import { DamaLocal } from './dama/DamaLocal';
import { DamaOnline } from './dama/DamaOnline';
import { DamaRules } from './dama/DamaRules';
import { FarkleLocal } from './farkle/FarkleLocal';
import { FarkleOnline } from './farkle/FarkleOnline';
import { FarkleRules } from './farkle/FarkleRules';
import { FiveDiceLocal } from './fivedice/FiveDiceLocal';
import { FiveDiceOnline } from './fivedice/FiveDiceOnline';
import { FiveDiceRules } from './fivedice/FiveDiceRules';
import { Forza4Local } from './forza4/Forza4Local';
import { Forza4Online } from './forza4/Forza4Online';
import { Forza4Rules } from './forza4/Forza4Rules';
import { HangmanLocal } from './hangman/HangmanLocal';
import { HangmanOnline } from './hangman/HangmanOnline';
import { HangmanRules } from './hangman/HangmanRules';
import { KabooLocal } from './kaboo/KabooLocal';
import { KabooOnline } from './kaboo/KabooOnline';
import { KabooRules } from './kaboo/KabooRules';
import { LudoLocal } from './ludo/LudoLocal';
import { LudoOnline } from './ludo/LudoOnline';
import { LudoRules } from './ludo/LudoRules';
import { MemoryLocal } from './memory/MemoryLocal';
import { MemoryOnline } from './memory/MemoryOnline';
import { MemoryRules } from './memory/MemoryRules';
import { OCA_MOVE_MS } from './oca/OcaBoard';
import { OcaLocal } from './oca/OcaLocal';
import { OcaOnline } from './oca/OcaOnline';
import { OcaRules } from './oca/OcaRules';
import { RpsLocal } from './rps/RpsLocal';
import { RpsOnline } from './rps/RpsOnline';
import { RpsRules } from './rps/RpsRules';
import { RubamazzoLocal } from './rubamazzo/RubamazzoLocal';
import { RubamazzoOnline } from './rubamazzo/RubamazzoOnline';
import { RubamazzoRules } from './rubamazzo/RubamazzoRules';
import { ScopaLocal } from './scopa/ScopaLocal';
import { ScopaOnline } from './scopa/ScopaOnline';
import { ScopaRules } from './scopa/ScopaRules';
import { ScartinoLocal } from './scartino/ScartinoLocal';
import { ScartinoOnline } from './scartino/ScartinoOnline';
import { ScartinoRules } from './scartino/ScartinoRules';
import { SolitaireLocal } from './solitaire/SolitaireLocal';
import { SolitaireOnline } from './solitaire/SolitaireOnline';
import { SolitaireRules } from './solitaire/SolitaireRules';
import { SnakeLocal } from './snake/SnakeLocal';
import { SnakeRules } from './snake/SnakeRules';
import { SudokuLocal } from './sudoku/SudokuLocal';
import { SudokuOnline } from './sudoku/SudokuOnline';
import { SudokuRules } from './sudoku/SudokuRules';
import { TrisLocal } from './tris/TrisLocal';
import { TrisOnline } from './tris/TrisOnline';
import { TrisRules } from './tris/TrisRules';

/** `solo`: the only mode of single-player games, or a game alone in an online one (e.g. Solitario Sfida). */
export type LocalMode = 'local' | 'cpu' | 'solo';

export interface OnlineGameProps {
  room: RoomView;
  /** null = spectator screen: no moves possible. */
  me: PlayerId | null;
  sendMove: (move: unknown) => void;
  /** Sends moves of real-time games, many a second, without waiting for replies. */
  streamMove?: (move: unknown) => void;
}

/** `name`, `tagline` and `players` are Italian keys: show them with `t()`. */
interface BaseGameUi {
  name: MessageDescriptor;
  icon: LucideIcon;
  /** Watercolor illustration (4:3), for the catalog and the game page. */
  art: string;
  tagline: MessageDescriptor;
  players: MessageDescriptor;
  /**
   * When the game was added to the platform (ISO date), for "Più recenti".
   * Read from git at build time, falling back to `ADDED_AT` (shared) when the
   * history isn't there (shallow clone, uncommitted game).
   */
  addedAt: string;
  localModes: LocalMode[];
  Local: ComponentType<{ mode: LocalMode }>;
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
   * show it first (e.g. the reveal of the last round).
   */
  endDelayMs?: number;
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
    id: 'tris',
    name: msg`Tris`,
    icon: Grid3x3,
    art: trisArt,
    tagline: msg`Tre in fila e hai vinto.`,
    players: msg`2 giocatori`,
    localModes: ['local', 'cpu'],
    Local: TrisLocal,
    Online: TrisOnline,
    Rules: TrisRules,
  },
  {
    id: 'ludo',
    name: msg`Ludo`,
    icon: Dices,
    art: ludoArt,
    tagline: msg`Tira il dado e porta a casa le tue pedine.`,
    players: msg`2–4 giocatori`,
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
    tagline: msg`Gioca la carta giusta e ruba il mazzetto agli altri.`,
    players: msg`2–4 giocatori`,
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
    tagline: msg`Prendi le carte dalla tavola e fai scopa.`,
    players: msg`2 o 4 giocatori`,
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
    tagline: msg`Il classico con le carte italiane: supera i 60 punti.`,
    players: msg`2 o 4 giocatori (a coppie)`,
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
    tagline: msg`Scarta per colore o numero e grida «Scartino!».`,
    players: msg`2–6 giocatori`,
    localModes: ['local', 'cpu'],
    Local: ScartinoLocal,
    Online: ScartinoOnline,
    Rules: ScartinoRules,
  },
  {
    id: 'hangman',
    name: msg`L'Impiccato`,
    icon: PencilLine,
    art: hangmanArt,
    tagline: msg`Indovina la parola prima che l’omino sia completo.`,
    players: msg`2 giocatori`,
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
    tagline: msg`Ricorda le tue carte coperte e grida «Change!» col totale più basso.`,
    players: msg`2–4 giocatori`,
    localModes: ['cpu'],
    Local: KabooLocal,
    Online: KabooOnline,
    Rules: KabooRules,
  },
  {
    id: 'rps',
    name: msg`Sasso, Carta, Forbice`,
    icon: Scissors,
    art: rpsArt,
    tagline: msg`Sfida lampo: scegli in segreto e scopri chi vince.`,
    players: msg`2 giocatori`,
    localModes: ['cpu'],
    Local: RpsLocal,
    Online: RpsOnline,
    Rules: RpsRules,
    endDelayMs: RPS_REVEAL_MS,
  },
  {
    id: 'forza4',
    name: msg`Linea 4`,
    icon: CircleDot,
    art: forza4Art,
    tagline: msg`Fai cadere i dischi e mettine quattro in fila.`,
    players: msg`2 giocatori`,
    localModes: ['local', 'cpu'],
    Local: Forza4Local,
    Online: Forza4Online,
    Rules: Forza4Rules,
  },
  {
    id: 'battleship',
    name: msg`Battaglia Navale`,
    icon: Ship,
    art: battleshipArt,
    tagline: msg`Schiera la flotta tra le isole e affonda quella avversaria.`,
    players: msg`2 giocatori`,
    localModes: ['cpu'],
    Local: BattleshipLocal,
    Online: BattleshipOnline,
    Rules: BattleshipRules,
  },
  {
    id: 'memory',
    name: msg`Colpo d'occhio`,
    icon: LayoutGrid,
    art: memoryArt,
    tagline: msg`Scopri due carte alla volta e trova più coppie dell'avversario.`,
    players: msg`2 giocatori`,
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
    tagline: msg`Sfida lampo in tempo reale: tira forte e difendi la porta.`,
    players: msg`2 giocatori`,
    localModes: ['cpu'],
    Local: AirHockeyLocal,
    Online: AirHockeyOnline,
    Rules: AirHockeyRules,
  },
  {
    id: 'farkle',
    name: msg`Farkle`,
    icon: Dice5,
    art: farkleArt,
    tagline: msg`Lancia sei dadi, metti da parte i punti e sappi quando fermarti.`,
    players: msg`2–4 giocatori`,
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
    tagline: msg`Cinque dadi, tre lanci e tredici caselle: chi fa più punti vince.`,
    players: msg`2–4 giocatori`,
    localModes: ['cpu'],
    Local: FiveDiceLocal,
    Online: FiveDiceOnline,
    Rules: FiveDiceRules,
  },
  {
    id: 'solitaire',
    name: msg`Solitario Sfida`,
    icon: Club,
    art: solitaireArt,
    tagline: msg`Stesso mazzo, stesso tempo: chi chiude prima le 4 scale?`,
    players: msg`1 o 2 giocatori`,
    localModes: ['solo', 'cpu'],
    Local: SolitaireLocal,
    Online: SolitaireOnline,
    Rules: SolitaireRules,
  },
  {
    id: 'dama',
    name: msg`Dama Italiana`,
    icon: Crown,
    art: damaArt,
    tagline: msg`Muovi in diagonale, cattura le pedine avversarie e fai dama.`,
    players: msg`2 giocatori`,
    localModes: ['local', 'cpu'],
    Local: DamaLocal,
    Online: DamaOnline,
    Rules: DamaRules,
  },
  {
    id: 'burraco',
    name: msg`Burraco`,
    icon: Diamond,
    art: burracoArt,
    tagline: msg`Cala scale e tris, fai burraco e chiudi con il pozzetto.`,
    players: msg`2–4 giocatori`,
    localModes: ['cpu'],
    Local: BurracoLocal,
    Online: BurracoOnline,
    Rules: BurracoRules,
  },
  {
    id: 'chess',
    name: msg`Scacchi`,
    icon: ChessKnight,
    art: chessArt,
    tagline: msg`Arrocco, en passant e promozione: dai scacco matto al re avversario.`,
    players: msg`2 giocatori`,
    localModes: ['local', 'cpu'],
    Local: ChessLocal,
    Online: ChessOnline,
    Rules: ChessRules,
  },
  {
    id: 'oca',
    name: msg`Gioco dell'Oca`,
    icon: Bird,
    art: ocaArt,
    tagline: msg`Lancia i dadi, sali sulle scale e arriva per primo alla casella 63.`,
    players: msg`2–4 giocatori`,
    localModes: ['local', 'cpu'],
    Local: OcaLocal,
    Online: OcaOnline,
    Rules: OcaRules,
    // The winning pawn walks to the goal before the end screen.
    endDelayMs: OCA_MOVE_MS,
  },
  {
    id: 'snake',
    solo: true,
    name: msg`Snake`,
    icon: Worm,
    art: snakeArt,
    tagline: msg`Guida il serpente, mangia la frutta e batti il record.`,
    players: msg`1 giocatore`,
    localModes: ['solo'],
    Local: SnakeLocal,
    Rules: SnakeRules,
  },
  {
    id: 'sudoku',
    name: msg`Sudoku`,
    icon: Hash,
    art: sudokuArt,
    tagline: msg`Riempi la griglia con i numeri da 1 a 9, senza ripetizioni.`,
    players: msg`1 o 2 giocatori`,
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
    tagline: msg`Fai scorrere le tessere, unisci quelle uguali e arriva a 2048.`,
    players: msg`1 giocatore`,
    localModes: ['solo'],
    Local: Local2048,
    Rules: Rules2048,
  },
  {
    id: 'fifteen',
    solo: true,
    name: msg`Gioco del 15`,
    icon: Puzzle,
    art: fifteenArt,
    tagline: msg`Fai scorrere le tessere e rimettile in ordine da 1 a 15.`,
    players: msg`1 giocatore`,
    localModes: ['solo'],
    Local: LocalFifteen,
    Rules: RulesFifteen,
  },
  {
    id: 'domino',
    name: msg`Domino`,
    icon: GripHorizontal,
    art: dominoArt,
    tagline: msg`Attacca le tessere con lo stesso numero e resta senza per primo.`,
    players: msg`2 o 4 giocatori`,
    localModes: ['cpu'],
    Local: DominoLocal,
    Online: DominoOnline,
    Rules: DominoRules,
  },
];

// Not defined outside Vite builds (e.g. in tests).
const gitDates = typeof __GAME_ADDED_AT__ === 'undefined' ? {} : __GAME_ADDED_AT__;

export const gameList = games.map((g) => ({ ...g, addedAt: gitDates[g.id] ?? ADDED_AT[g.id] }) as GameUi);

/** Games that can be played online (rooms, invites, leaderboard). */
export const onlineGameList = gameList.filter((g): g is OnlineGameUi => !g.solo);

export const findGame = (id: string | undefined) => gameList.find((g) => g.id === id);

export const findOnlineGame = (id: string | undefined) => onlineGameList.find((g) => g.id === id);
