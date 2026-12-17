import type { GameId } from './registry';

/**
 * Italian names of the online games, for texts made outside the client (push
 * notifications). They are the same as the names in client/src/games, so the
 * client's catalogs translate them (checked by a client test).
 */
export const GAME_NAMES: Record<GameId, string> = {
  tris: 'Tris',
  ludo: 'Ludo',
  rubamazzo: 'Rubamazzo',
  scopa: 'Scopa',
  briscola: 'Briscola',
  scartino: 'Scartino',
  hangman: "L'Impiccato",
  kaboo: 'Change!',
  rps: 'Sasso, Carta, Forbice',
  forza4: 'Linea 4',
  battleship: 'Battaglia Navale',
  memory: "Colpo d'occhio",
  airhockey: 'Air Hockey',
  farkle: 'Farkle',
  solitaire: 'Solitario Sfida',
  dama: 'Dama Italiana',
  burraco: 'Burraco',
  chess: 'Scacchi',
  oca: "Gioco dell'Oca",
  sudoku: 'Sudoku',
  domino: 'Domino',
  fivedice: '5 Dice',
  mole: 'Acchiappa la talpa',
  habanero: 'Habanero',
};
