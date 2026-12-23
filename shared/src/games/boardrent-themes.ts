import { msg } from '../i18n';
import { BOARD_RENT_CARDS, BOARD_RENT_SQUARES, type BoardRentDeck } from './boardrent-board';

/*
 * Themes of Board Rent: other names for the same squares and cards. Prices,
 * rents and effects are always those of `boardrent-board.ts`. The look of each
 * theme (icons, colours, the other words) is in the client.
 */

export type BoardRentThemeId = 'classic' | 'sweets';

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

const sweets: BoardRentTheme = {
  label: msg('Regno dei Dolci'),
  squares: [
    msg('Apertura Forno!'),
    msg('Bottega del Pane'),
    msg('Ricette Segrete'),
    msg('Chiosco delle Crepes'),
    msg('Tassa sullo Zucchero'),
    msg('Furgoncino dei Cornetti'),
    msg('Angolo dei Biscotti'),
    msg('Fuori Menù'),
    msg('Casa della Marmellata'),
    msg('Forno delle Brioche'),
    msg('In Pausa / Nel Frigo'),
    msg('Gelateria Artigianale'),
    msg('Mulino'),
    msg('Lounge del Tè'),
    msg('Fabbrica di Caramelle'),
    msg('Bicicletta del Gelataio'),
    msg('Pasticceria Viennese'),
    msg('Ricette Segrete'),
    msg('Regno del Tiramisù'),
    msg('Atelier della Meringa'),
    msg('Pausa Caffè'),
    msg('Villa del Cioccolato'),
    msg('Fuori Menù'),
    msg('Giardino dei Macaron'),
    msg('Terrazza dei Profiteroles'),
    msg('Vespa delle Torte'),
    msg('Boutique dei Cupcake'),
    msg('Laboratorio della Glassa'),
    msg('Zuccherificio'),
    msg('Salone del Millefoglie'),
    msg('Torta Bruciata! Vai nel Frigo'),
    msg('Gran Caffè Liberty'),
    msg('Palazzo della Pralina'),
    msg('Ricette Segrete'),
    msg('Accademia del Dolce'),
    msg('Carretto dello Zucchero'),
    msg('Fuori Menù'),
    msg('Torre della Torta Reale'),
    msg('Bolletta del Forno'),
    msg('Pasticceria Imperiale'),
  ],
  cards: {
    chance: [
      msg("Vai all'Apertura Forno! (Incassi 200 Gocce di cioccolato)."),
      msg(
        "Torta bruciata! Vai direttamente nel Frigo senza passare dall'Apertura Forno e senza incassare le 200 Gocce di cioccolato.",
      ),
      msg(
        'Pass di sbrinamento (Esci gratis dal Frigo): conserva questa carta finché non ti serve (puoi anche venderla).',
      ),
      msg(
        "Festa del gelato: vai alla Gelateria Artigianale. (Se passi dall'Apertura Forno, incassa 200 Gocce di cioccolato).",
      ),
      msg("Corri alla Pasticceria Imperiale! (Se passi dall'Apertura Forno, incassa 200 Gocce di cioccolato)."),
      msg(
        'Consegna lampo: avanza fino al Mezzo di consegna più vicino. Se è libero puoi comprarlo; se ha già un proprietario, paga il doppio del normale affitto.',
      ),
      msg('Torna indietro di 3 caselle: hai dimenticato lo zucchero a velo sul bancone.'),
      msg('Multa per troppe briciole: paga 15 Gocce di cioccolato.'),
      msg('Il lievito è perfetto: la banca ti paga un dividendo di 50 Gocce di cioccolato.'),
      msg(
        'Manutenzione forno e vetrine: paga 25 Gocce per ogni Cupcake e 100 Gocce per ogni Torta nuziale a 3 piani che possiedi.',
      ),
      msg('Sei stato eletto Capo Pasticcere: paga 50 Gocce di cioccolato a ciascun altro giocatore.'),
      msg('La tua torta ha conquistato tutti: incassa 150 Gocce di cioccolato.'),
      msg(
        "Voglia di cioccolato: vai alla Terrazza dei Profiteroles. (Se passi dall'Apertura Forno, incassa 200 Gocce di cioccolato).",
      ),
      msg(
        'Altro ordine urgente: avanza fino al Mezzo di consegna più vicino. Se è libero puoi comprarlo; se ha già un proprietario, paga il doppio del normale affitto.',
      ),
      msg(
        'Manca la farina: avanza fino a Mulino o Zuccherificio (il più vicino). Se è libero puoi comprarlo; se ha già un proprietario, tira i dadi e paga 10 volte il risultato in Gocce di cioccolato.',
      ),
      msg(
        "Gita golosa: vai al Furgoncino dei Cornetti. (Se passi dall'Apertura Forno, incassa 200 Gocce di cioccolato).",
      ),
    ],
    chest: [
      msg("Vai all'Apertura Forno! (Incassi 200 Gocce di cioccolato)."),
      msg(
        "Torta bruciata! Vai direttamente nel Frigo senza passare dall'Apertura Forno e senza incassare le 200 Gocce di cioccolato.",
      ),
      msg(
        'Pass di sbrinamento (Esci gratis dal Frigo): conserva questa carta finché non ti serve (puoi anche venderla).',
      ),
      msg('Errore di cassa in pasticceria: incassa 200 Gocce di cioccolato.'),
      msg('Visita dal dentista (troppi dolci!): paga 50 Gocce di cioccolato.'),
      msg('Vendita record di biscotti: incassa 50 Gocce di cioccolato.'),
      msg('Compleanno del pasticcere: ricevi 10 Gocce di cioccolato da ogni altro giocatore.'),
      msg('Rimborso sullo zucchero: incassa 20 Gocce di cioccolato.'),
      msg('Corso di alta decorazione: paga 50 Gocce di cioccolato.'),
      msg('Eredità della nonna (il suo ricettario segreto): incassa 100 Gocce di cioccolato.'),
      msg('Secondo posto al concorso "Glassa d\'Oro": incassa 10 Gocce di cioccolato.'),
      msg(
        'Controllo igiene e vetrine: paga 40 Gocce per ogni Cupcake e 115 Gocce per ogni Torta nuziale a 3 piani che possiedi.',
      ),
      msg('La tua ricetta è virale: incassa 100 Gocce di cioccolato.'),
      msg('Spese per ingredienti biologici: paga 100 Gocce di cioccolato.'),
      msg('Consulenza per una torta su misura: incassa 25 Gocce di cioccolato.'),
      msg("Ritorna alla Bottega del Pane (senza incassare le 200 Gocce di cioccolato dell'Apertura Forno)."),
    ],
  },
  pawns: 8,
};

export const BOARD_RENT_THEMES: Readonly<Record<BoardRentThemeId, BoardRentTheme>> = { classic, sweets };

export const isBoardRentTheme = (id: unknown): id is BoardRentThemeId =>
  typeof id === 'string' && Object.hasOwn(BOARD_RENT_THEMES, id);
