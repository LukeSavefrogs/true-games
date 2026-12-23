import { msg } from '../i18n';
import { BOARD_RENT_CARDS, BOARD_RENT_SQUARES, type BoardRentDeck } from './boardrent-board';

/*
 * Themes of Board Rent: other names for the same squares and cards. Prices,
 * rents and effects are always those of `boardrent-board.ts`. The look of each
 * theme (icons, colours, the other words) is in the client.
 */

export type BoardRentThemeId = 'classic' | 'arcade';

export interface BoardRentTheme {
  label: string;
  /** Name of each square, in the order of the board. */
  squares: readonly string[];
  /** Text of each card, in the order of `BOARD_RENT_CARDS`. */
  cards: Readonly<Record<BoardRentDeck, readonly string[]>>;
  /** Pawns to choose from (more than the players). */
  pawns: number;
}

const classic: BoardRentTheme = {
  label: msg('Classico'),
  squares: BOARD_RENT_SQUARES.map((sq) => sq.name),
  cards: {
    chance: BOARD_RENT_CARDS.chance.map((c) => c.text),
    chest: BOARD_RENT_CARDS.chest.map((c) => c.text),
  },
  pawns: 10,
};

const arcade: BoardRentTheme = {
  label: msg('Arcade Retrogame'),
  squares: [
    msg('START! / Inserisci Gettone'),
    msg('Angolo Flipper'),
    msg('Power-Up'),
    msg('Stanza dei Gettoni'),
    msg('Riparazione Cabinato'),
    msg('Warp Zone Nord'),
    msg('Corridoio Retro'),
    msg('Glitch!'),
    msg('Zona Calcio Balilla'),
    msg('Angolo Macchinette'),
    msg('Spettatore / Game Over (In Pausa)'),
    msg('Pista Neon'),
    msg('Generatore Elettrico'),
    msg('Area Puzzle'),
    msg('Saletta Platform'),
    msg('Warp Zone Est'),
    msg('Sala Picchiaduro'),
    msg('Power-Up'),
    msg('Arena Corse'),
    msg('Zona Sparatutto'),
    msg('Area Relax / Checkpoint'),
    msg('Tunnel Cyberpunk'),
    msg('Glitch!'),
    msg('Terrazza Pixel'),
    msg('Cupola Laser'),
    msg('Warp Zone Sud'),
    msg('Studio Sviluppatori'),
    msg('Laboratorio Console'),
    msg('Server Centrale'),
    msg('Museo del Videogioco'),
    msg('Schermata Blu! Vai al Game Over'),
    msg('Gran Sala VR'),
    msg('Arena Torneo'),
    msg('Power-Up'),
    msg('Palazzo Esports'),
    msg('Warp Zone Ovest'),
    msg('Glitch!'),
    msg('Torre High Score'),
    msg('Abbonamento Sala Giochi'),
    msg('Gran Sala Arcade'),
  ],
  cards: {
    chance: [
      msg('Vai allo START! (Incassi 200 Gettoni).'),
      msg('Schermata Blu! Vai direttamente al Game Over senza passare dallo START! e senza incassare i 200 Gettoni.'),
      msg('Vita Extra (Esci gratis dal Game Over): conserva questa carta finché non ti serve (puoi anche venderla).'),
      msg('Riflessi al neon: vai alla Pista Neon. (Se passi dallo START!, incassa 200 Gettoni).'),
      msg('Corri alla Gran Sala Arcade! (Se passi dallo START!, incassa 200 Gettoni).'),
      msg(
        "Teletrasporto d'emergenza: avanza fino alla Warp Zone più vicina. Se è libera puoi comprarla; se ha già un proprietario, paga il doppio del normale affitto.",
      ),
      msg('Lag improvviso: torna indietro di 3 caselle.'),
      msg('Multa per spam nel leaderboard: paga 15 Gettoni.'),
      msg('Combo perfetta: la sala giochi ti paga un bonus di 50 Gettoni.'),
      msg('Aggiornamento firmware: paga 25 Gettoni per ogni Cabinato e 100 Gettoni per ogni Sala Giochi che possiedi.'),
      msg('Sei stato eletto Campione del Torneo: paga 50 Gettoni a ciascun altro giocatore.'),
      msg('Hai battuto il record del mese: incassa 150 Gettoni.'),
      msg('Interferenza laser: vai alla Cupola Laser. (Se passi dallo START!, incassa 200 Gettoni).'),
      msg(
        'Bug nel portale: avanza fino alla Warp Zone più vicina. Se è libera puoi comprarla; se ha già un proprietario, paga il doppio del normale affitto.',
      ),
      msg(
        'Calo di tensione: avanza fino al Generatore Elettrico o al Server Centrale (il più vicino). Se è libero puoi comprarlo; se ha già un proprietario, tira i dadi e paga 10 volte il risultato in Gettoni.',
      ),
      msg('Partita lampo: vai alla Warp Zone Nord. (Se passi dallo START!, incassa 200 Gettoni).'),
    ],
    chest: [
      msg('Vai allo START! (Incassi 200 Gettoni).'),
      msg('Schermata Blu! Vai direttamente al Game Over senza passare dallo START! e senza incassare i 200 Gettoni.'),
      msg('Vita Extra (Esci gratis dal Game Over): conserva questa carta finché non ti serve (puoi anche venderla).'),
      msg('Jackpot alla gettoniera: incassa 200 Gettoni.'),
      msg('Sostituzione joystick rotto: paga 50 Gettoni.'),
      msg('Vendita di una cartuccia rara: incassa 50 Gettoni.'),
      msg('Sfida di compleanno in sala giochi: ricevi 10 Gettoni da ogni altro giocatore.'),
      msg('Rimborso gettone incastrato: incassa 20 Gettoni.'),
      msg('Iscrizione al torneo regionale: paga 50 Gettoni.'),
      msg('La tua speedrun è virale: incassa 100 Gettoni.'),
      msg('Secondo posto alla gara di flipper: incassa 10 Gettoni.'),
      msg(
        'Revisione elettrica della sala: paga 40 Gettoni per ogni Cabinato e 115 Gettoni per ogni Sala Giochi che possiedi.',
      ),
      msg('Hai trovato una console vintage sigillata: incassa 100 Gettoni.'),
      msg('Manutenzione schermi CRT: paga 100 Gettoni.'),
      msg('Consulenza da pro-player: incassa 25 Gettoni.'),
      msg("Ritorna all'Angolo Flipper (senza incassare i 200 Gettoni dello START!)."),
    ],
  },
  pawns: 8,
};

export const BOARD_RENT_THEMES: Readonly<Record<BoardRentThemeId, BoardRentTheme>> = { classic, arcade };

export const isBoardRentTheme = (id: unknown): id is BoardRentThemeId =>
  typeof id === 'string' && Object.hasOwn(BOARD_RENT_THEMES, id);
