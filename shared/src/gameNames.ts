import type { GameId, SoloGameId } from './registry';

/**
 * Italian names of the games, for texts made outside the client (push
 * notifications). They are the same as the names in client/src/games, so the
 * client's catalogs translate them (checked by a client test).
 */
export const GAME_NAMES: Record<GameId | SoloGameId, string> = {
  tictactoe: 'Tris',
  ludo: 'Ludo',
  rubamazzo: 'Rubamazzo',
  scopa: 'Scopa',
  briscola: 'Briscola',
  scartino: 'Scartino',
  hangman: "L'Impiccato",
  kaboo: 'Change!',
  rps: 'Sasso, Carta, Forbice',
  line4: 'Linea 4',
  battleship: 'Battaglia Navale',
  memory: "Colpo d'occhio",
  airhockey: 'Air Hockey',
  farkle: 'Farkle',
  solitaire: 'Solitario Sfida',
  checkers: 'Dama Italiana',
  burraco: 'Burraco',
  chess: 'Scacchi',
  goose: "Gioco dell'Oca",
  sudoku: 'Sudoku',
  domino: 'Domino',
  fivedice: '5 Dice',
  mole: 'Acchiappa la talpa',
  snake: 'Snake',
  '2048': '2048',
  fifteen: 'Gioco del 15',
  blocks: 'Pioggia di blocchi',
  blockpuzzle: 'Puzzle di blocchi',
  habanero: 'Habanero',
  drawpass: 'DrawPass',
  papersecrets: 'Segreti di carta',
  boardrent: 'Board Rent',
};
