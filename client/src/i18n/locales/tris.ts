import type { Catalog } from '../types';

// Tic-tac-toe (games/tris), plus texts shared by the local games (tris, ludo, briscola).
export default {
  en: {
    croce: 'cross',
    cerchio: 'circle',
    'Casella {n}': 'Square {n}',
    'Casella {n}: {mark}': 'Square {n}: {mark}',
    facile: 'easy',
    media: 'medium',
    impossibile: 'impossible',
    'Turno di {name}': "{name}'s turn",

    // Shared by the local games
    Tu: 'You',
    '(tu)': '(you)',
    'Giocatore {n}': 'Player {n}',
    'Tocca a {name}…': "{name}'s turn…",
    Pari: 'Draws',
    'Quanti avversari?': 'How many opponents?',
    'Quanti giocatori?': 'How many players?',
    'Cambia numero di avversari': 'Change number of opponents',
    'Cambia numero di giocatori': 'Change number of players',
    'Le partite contro la CPU non assegnano punti in classifica.':
      'Games against the CPU do not count towards the leaderboard.',
  },
  es: {
    croce: 'cruz',
    cerchio: 'círculo',
    'Casella {n}': 'Casilla {n}',
    'Casella {n}: {mark}': 'Casilla {n}: {mark}',
    facile: 'fácil',
    media: 'media',
    impossibile: 'imposible',
    'Turno di {name}': 'Turno de {name}',

    // Shared by the local games
    Tu: 'Tú',
    '(tu)': '(tú)',
    'Giocatore {n}': 'Jugador {n}',
    'Tocca a {name}…': 'Le toca a {name}…',
    Pari: 'Empates',
    'Quanti avversari?': '¿Cuántos rivales?',
    'Quanti giocatori?': '¿Cuántos jugadores?',
    'Cambia numero di avversari': 'Cambiar número de rivales',
    'Cambia numero di giocatori': 'Cambiar número de jugadores',
    'Le partite contro la CPU non assegnano punti in classifica.':
      'Las partidas contra la CPU no suman puntos en la clasificación.',
  },
} satisfies Catalog;
