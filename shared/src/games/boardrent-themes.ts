import { msg } from '../i18n';
import { BOARD_RENT_CARDS, BOARD_RENT_SQUARES, type BoardRentDeck } from './boardrent-board';

/*
 * Themes of Board Rent: other names for the same squares and cards. Prices,
 * rents and effects are always those of `boardrent-board.ts`. The look of each
 * theme (icons, colours, the other words) is in the client.
 */

export type BoardRentThemeId = 'classic' | 'forest';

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

const forest: BoardRentTheme = {
  label: msg('Bosco Incantato'),
  squares: [
    msg('Sorgente del Bosco'),
    msg('Cespo di More'),
    msg('Pozioni e Segreti'),
    msg('Tana del Tasso'),
    msg('Offerta agli Spiriti del Bosco'),
    msg('Ponte di Legno'),
    msg('Ruscello Argentato'),
    msg('Sorprese del Bosco'),
    msg('Prato dei Soffioni'),
    msg('Boschetto di Betulle'),
    msg('Passaggio / Nella Ragnatela'),
    msg('Giardino delle Fate'),
    msg('Mulino ad Acqua'),
    msg('Angolo dei Funghi'),
    msg('Laghetto delle Ninfee'),
    msg('Sentiero delle Lucciole'),
    msg('Quercia Secca'),
    msg('Pozioni e Segreti'),
    msg('Cascata delle Lucciole'),
    msg('Grotta del Muschio'),
    msg('Radura di Muschio'),
    msg('Cerchio dei Druidi'),
    msg('Sorprese del Bosco'),
    msg('Ponte Sospeso'),
    msg('Radura dei Cervi'),
    msg('Guado del Torrente'),
    msg('Torre del Gufo'),
    msg('Serra Selvatica'),
    msg('Grande Alveare'),
    msg('Albero della Luna'),
    msg('Incantesimo! Finisci nella Ragnatela'),
    msg('Cittadella degli Elfi'),
    msg("Bosco d'Ambra"),
    msg('Pozioni e Segreti'),
    msg('Santuario del Vento'),
    msg("Arco d'Edera"),
    msg('Sorprese del Bosco'),
    msg('Quercia Millenaria'),
    msg('Decima del Guardiano'),
    msg('Cuore della Foresta'),
  ],
  cards: {
    chance: [
      msg("Vai alla Sorgente del Bosco! (Incassi 200 Ghiande d'oro)."),
      msg(
        "Incantesimo! Finisci direttamente nella Ragnatela senza passare dalla Sorgente del Bosco e senza incassare le 200 Ghiande d'oro.",
      ),
      msg(
        "Forbici d'argento (Esci gratis dalla Ragnatela): conserva questa carta finché non ti serve (puoi anche venderla).",
      ),
      msg("Danza fatata: vai al Giardino delle Fate. (Se passi dalla Sorgente del Bosco, incassa 200 Ghiande d'oro)."),
      msg("Corri al Cuore della Foresta! (Se passi dalla Sorgente del Bosco, incassa 200 Ghiande d'oro)."),
      msg(
        'Vento favorevole: avanza fino al Sentiero (o Ponte) più vicino. Se è libero puoi comprarlo; se ha già un proprietario, paga il doppio del normale affitto.',
      ),
      msg('Sentiero nebbioso: torna indietro di 3 caselle.'),
      msg("Multa per troppe impronte di fango: paga 15 Ghiande d'oro."),
      msg("Raccolto abbondante: il bosco ti dona un dividendo di 50 Ghiande d'oro."),
      msg(
        "Riparazione dopo la tempesta: paga 25 Ghiande per ogni Fungo Casetta e 100 Ghiande per ogni Casa sull'Albero che possiedi.",
      ),
      msg("Sei stato nominato Custode del Bosco: paga 50 Ghiande d'oro a ciascun altro giocatore."),
      msg("La tua lanterna guida la foresta: incassa 150 Ghiande d'oro."),
      msg(
        "Richiamo della radura: vai alla Radura dei Cervi. (Se passi dalla Sorgente del Bosco, incassa 200 Ghiande d'oro).",
      ),
      msg(
        'Soffio tra i rami: avanza fino al Sentiero (o Ponte) più vicino. Se è libero puoi comprarlo; se ha già un proprietario, paga il doppio del normale affitto.',
      ),
      msg(
        "Scorte d'acqua o miele: avanza fino al Mulino ad Acqua o al Grande Alveare (il più vicino). Se è libero puoi comprarlo; se ha già un proprietario, tira i dadi e paga 10 volte il risultato in Ghiande d'oro.",
      ),
      msg(
        "Passeggiata al tramonto: vai al Ponte di Legno. (Se passi dalla Sorgente del Bosco, incassa 200 Ghiande d'oro).",
      ),
    ],
    chest: [
      msg("Vai alla Sorgente del Bosco! (Incassi 200 Ghiande d'oro)."),
      msg(
        "Incantesimo! Finisci direttamente nella Ragnatela senza passare dalla Sorgente del Bosco e senza incassare le 200 Ghiande d'oro.",
      ),
      msg(
        "Forbici d'argento (Esci gratis dalla Ragnatela): conserva questa carta finché non ti serve (puoi anche venderla).",
      ),
      msg("Scoperta di un tesoro tra le radici: incassa 200 Ghiande d'oro."),
      msg("Antidoto contro i rovi: paga 50 Ghiande d'oro."),
      msg("Vendita di bacche rare: incassa 50 Ghiande d'oro."),
      msg("Festa del solstizio: ricevi 10 Ghiande d'oro da ogni altro giocatore."),
      msg("Rimborso di miele dal Grande Alveare: incassa 20 Ghiande d'oro."),
      msg("Lezione di erboristeria: paga 50 Ghiande d'oro."),
      msg("Eredità dell'antico druido: incassa 100 Ghiande d'oro."),
      msg("Secondo posto alla gara delle lucciole: incassa 10 Ghiande d'oro."),
      msg(
        "Cura di radici e fronde: paga 40 Ghiande per ogni Fungo Casetta e 115 Ghiande per ogni Casa sull'Albero che possiedi.",
      ),
      msg("La tua pozione di luce è celebre: incassa 100 Ghiande d'oro."),
      msg("Acquisto di semi antichi: paga 100 Ghiande d'oro."),
      msg("Consulenza per un incantesimo su misura: incassa 25 Ghiande d'oro."),
      msg("Ritorna al Cespo di More (senza incassare le 200 Ghiande d'oro della Sorgente del Bosco)."),
    ],
  },
  pawns: 8,
};

export const BOARD_RENT_THEMES: Readonly<Record<BoardRentThemeId, BoardRentTheme>> = { classic, forest };

export const isBoardRentTheme = (id: unknown): id is BoardRentThemeId =>
  typeof id === 'string' && Object.hasOwn(BOARD_RENT_THEMES, id);
