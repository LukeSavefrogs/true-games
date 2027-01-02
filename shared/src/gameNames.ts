import type { GameId, SoloGameId } from './registry';

/**
 * English names of the games, for texts made outside the client (push
 * notifications). They are the same as the names in client/src/games, so the
 * client's catalogs translate them (checked by a client test).
 */
export const GAME_NAMES: Record<GameId | SoloGameId, string> = {
  tictactoe: 'Tic-Tac-Toe',
  ludo: 'Ludo',
  rubamazzo: 'Rubamazzo',
  scopa: 'Scopa',
  briscola: 'Briscola',
  scartino: 'Scartino',
  hangman: 'Hangman',
  kaboo: 'Change!',
  rps: 'Rock, Paper, Scissors',
  line4: 'Line 4',
  battleship: 'Battleship',
  memory: 'At a Glance',
  airhockey: 'Air Hockey',
  tennis: 'Tennis',
  farkle: 'Farkle',
  solitaire: 'Solitaire',
  checkers: 'Italian Checkers',
  burraco: 'Burraco',
  cribbage: 'Cribbage',
  chess: 'Chess',
  goose: 'Game of the Goose',
  sudoku: 'Sudoku',
  domino: 'Dominoes',
  fivedice: '5 Dice',
  mole: 'Catch the Mole',
  snake: 'Snake',
  '2048': '2048',
  fifteen: '15 Puzzle',
  blocks: 'Block Rain',
  brickbreaker: 'Brick Breaker',
  blockpuzzle: 'Block Puzzle',
  habanero: 'Habanero',
  drawpass: 'DrawPass',
  papersecrets: 'Paper Secrets',
  boardrent: 'Board Rent',
};
