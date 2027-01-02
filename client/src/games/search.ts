import type { GameId, SoloGameId } from '@veroplay/shared';
import Fuse from 'fuse.js';

type CatalogGameId = GameId | SoloGameId;

/**
 * Other names players may look for, in any language: they only feed the
 * search and are never shown. Only names of the same game, not of similar
 * ones (except Canasta, often used for Burraco). Typos, accents and case don't need an entry.
 */
export const SEARCH_ALIASES: Record<CatalogGameId, readonly string[]> = {
  tictactoe: [
    'Tris',
    'Tic Tac Toe',
    'Tictactoe',
    '3 in fila',
    '3 in a Row',
    '3 en raya',
    'Tres en raya',
    'Filetto',
    'Noughts and Crosses',
    'Tre in fila',
    'Three in a Row',
  ],
  papersecrets: [
    'Consequences',
    'Cadavre exquis',
    'Cadavere squisito',
    'Foglietto piegato',
    'Sigaretta',
    'Papelitos doblados',
    'Cadáver exquisito',
  ],
  ludo: ["Non t'arrabbiare", 'Parchís'],
  rubamazzo: ['Rubamazzetto', 'Ruba mazzetto', 'Ruba mazzo'],
  scopa: [],
  briscola: [],
  scartino: ['Uno'],
  hangman: ['Impiccato', 'Hangman', 'Ahorcado'],
  kaboo: ['Kaboo', 'Cabo', 'Cambio'],
  line4: [
    'Forza 4',
    'Forza quattro',
    'Connect 4',
    'Connect Four',
    'Four in a Row',
    '4 in a Row',
    'Quattro in fila',
    '4 in fila',
    'Cuatro en raya',
    '4 en raya',
    'Conecta 4',
  ],
  rps: [
    'Morra cinese',
    'Carta forbice sasso',
    'Rock Paper Scissors',
    'Piedra papel o tijera',
    'Jankenpon',
    'Scissors',
    'Tijera',
  ],
  memory: ['Memory', 'Concentration', 'Trova le coppie', 'Coppie', 'Pairs', 'Matching Pairs', 'Parejas', 'Memorama'],
  battleship: ['Battleship', 'Affonda la flotta', 'Sea Battle', 'Batalla naval', 'Hundir la flota', 'Flotta', 'Flota'],
  tennis: ['Pong', 'Ping pong', 'Ping', 'Table tennis', 'Paddles', 'Racchette', 'Raquetas', 'Paletas'],
  airhockey: ['Hockey', 'Disco hockey', 'Hockey de mesa'],
  farkle: ['Diecimila', '10000', '10.000', 'Ten Thousand', 'Diez mil', 'Zilch', 'Zonk', 'Dadi', 'Dados'],
  solitaire: ['Klondike', 'Solitaire', 'Patience'],
  checkers: ['Checkers', 'Draughts', 'Damas'],
  domino: ['Dominoes'],
  cribbage: ['Crib', 'Kribbage'],
  drawpass: [
    'Telefono senza fili',
    'Gartic Phone',
    'Telestrations',
    'Broken Picture Phone',
    'Draw Pass',
    'Teléfono descompuesto',
    'Teléfono escacharrado',
    'Disegna e indovina',
    'Sketch & Guess',
    'Skribbl',
    'Pictionary',
    'Draw and guess',
    'Dibuja y adivina',
    'Macaron',
    'Sandwich',
  ],
  sudoku: ['Number Place'],
  mole: [
    'Whac-A-Mole',
    'Whack a Mole',
    'Mole',
    'Schiaccia la talpa',
    'Colpisci la talpa',
    'Talpa',
    'Golpea al topo',
    'Topo',
  ],
  burraco: ['Buraco', 'Canasta'],
  goose: ['Oca', 'Game of the Goose', 'Goose Game', 'Juego de la Oca'],
  chess: ['Chess', 'Ajedrez'],
  fivedice: ['Yahtzee', 'Yatzy', 'Kniffel', 'Cinque dadi', 'Five Dice', 'Cinco dados', 'Dadi', 'Dados'],
  boardrent: [
    'Monopoly',
    'Monopoli',
    'Monopolio',
    'Monopol',
    "The Landlord's Game",
    "Landlord's Game",
    'El Palé',
    'Palé',
  ],
  habanero: ['Exploding Kittens', 'Kittens', 'Gattini esplosivi'],
  snake: ['Serpente', 'Serpentone', 'Serpiente', 'Culebrita'],
  '2048': ['Unisci i numeri', 'Merge Numbers'],
  fifteen: [
    'Gioco del quindici',
    'Quindici',
    '15 Puzzle',
    'Fifteen Puzzle',
    'Sliding Puzzle',
    'Puzzle scorrevole',
    'Puzle del 15',
  ],
  blocks: ['Tetris', 'Tetramini', 'Tetromino', 'Falling Blocks', 'Block Rain'],
  brickbreaker: ['Breakout', 'Arkanoid', 'Bricks', 'Mattoncini', 'Rompiladrillos'],
  blockpuzzle: ['Block Blast', 'Blast', 'Woodoku', 'Blockudoku', '1010', 'Wood Puzzle', 'Puzzle di legno'],
};

/** Finds games even with a few typos ("scacci", "sudocu"), ignoring accents. */
const OPTIONS = { threshold: 0.24, ignoreDiacritics: true };

/** Ids of the games whose (translated) title or one of the aliases matches the query. */
export function searchGames(query: string, games: readonly { id: CatalogGameId; name: string }[]) {
  const titles = new Fuse(games, { ...OPTIONS, keys: ['name'], ignoreLocation: true });
  // Aliases match only from their start, so "tris" doesn't find "Tetris".
  const aliases = new Fuse(
    games.map(({ id }) => ({ id, aliases: SEARCH_ALIASES[id] })),
    { ...OPTIONS, keys: ['aliases'], distance: 5 },
  );
  return new Set([...titles.search(query), ...aliases.search(query)].map((r) => r.item.id));
}
