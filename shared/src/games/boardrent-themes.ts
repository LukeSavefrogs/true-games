import { msg } from '../i18n';
import { BOARD_RENT_CARDS, BOARD_RENT_SQUARES, type BoardRentDeck } from './boardrent-board';

/*
 * Themes of Board Rent: other names for the same squares and cards. Prices,
 * rents and effects are always those of `boardrent-board.ts`. The look of each
 * theme (icons, colours, the other words) is in the client.
 */

export type BoardRentThemeId = 'classic' | 'italy';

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

const italy: BoardRentTheme = {
  label: msg('Italia'),
  squares: [
    msg('Piazza Grande'),
    msg('Vicolo del Borgo'),
    msg("Meraviglie d'Italia"),
    msg('Piazzetta della Fontana'),
    msg('Tassa di Soggiorno'),
    msg('Freccia del Nord'),
    msg('Sassi di Matera'),
    msg('Imprevisti di Viaggio'),
    msg('Trulli di Alberobello'),
    msg('Borgo di Civita'),
    msg('In Attesa / Bloccato nel Traffico'),
    msg('Lungomare di Bari'),
    msg('Acquedotto Antico'),
    msg('Torre di Pisa'),
    msg('Arena di Verona'),
    msg('Trenino delle Dolomiti'),
    msg('Portici di Bologna'),
    msg("Meraviglie d'Italia"),
    msg('Piazza Castello (Torino)'),
    msg('Reggia di Caserta'),
    msg('Pausa Aperitivo'),
    msg('Duomo di Milano'),
    msg('Imprevisti di Viaggio'),
    msg('Spaccanapoli'),
    msg('Teatro Massimo (Palermo)'),
    msg('Espresso del Tirreno'),
    msg('Cinque Terre'),
    msg('Costiera Amalfitana'),
    msg('Frantoio Storico'),
    msg('Costa Smeralda'),
    msg('Ingorgo! Bloccato nel Traffico'),
    msg('Piazza del Campo (Siena)'),
    msg('Ponte Vecchio (Firenze)'),
    msg("Meraviglie d'Italia"),
    msg('Canal Grande (Venezia)'),
    msg('Traghetto per le Isole'),
    msg('Imprevisti di Viaggio'),
    msg('Fontana di Trevi'),
    msg('Pedaggio Autostradale'),
    msg('Colosseo'),
  ],
  cards: {
    chance: [
      msg('Vai a Piazza Grande! (Incassi 200 Fiorini).'),
      msg(
        'Ingorgo! Finisci direttamente in Bloccato nel Traffico senza passare da Piazza Grande e senza incassare i 200 Fiorini.',
      ),
      msg(
        'Pass ZTL (Esci gratis da Bloccato nel Traffico): conserva questa carta finché non ti serve (puoi anche venderla).',
      ),
      msg('Passeggiata sul mare: vai al Lungomare di Bari. (Se passi da Piazza Grande, incassa 200 Fiorini).'),
      msg('Corri al Colosseo! (Se passi da Piazza Grande, incassa 200 Fiorini).'),
      msg(
        'Coincidenza lampo: avanza fino al Trasporto più vicino (Freccia del Nord, Trenino delle Dolomiti, Espresso del Tirreno o Traghetto per le Isole). Se è libero puoi comprarlo; se ha già un proprietario, paga il doppio del normale affitto.',
      ),
      msg('Deviazione stradale: torna indietro di 3 caselle.'),
      msg('Multa per divieto di sosta: paga 15 Fiorini.'),
      msg('Stagione turistica da record: la banca ti paga un dividendo di 50 Fiorini.'),
      msg(
        "Restauro di facciate e tetti: paga 25 Fiorini per ogni Trattoria e 100 Fiorini per ogni Palazzo d'Epoca che possiedi.",
      ),
      msg('Sei stato eletto Presidente della Pro Loco: paga 50 Fiorini a ciascun altro giocatore.'),
      msg('Il tuo agriturismo ha vinto un premio: incassa 150 Fiorini.'),
      msg("Serata all'opera: vai al Teatro Massimo (Palermo). (Se passi da Piazza Grande, incassa 200 Fiorini)."),
      msg(
        'Cambio di itinerario: avanza fino al Trasporto più vicino. Se è libero puoi comprarlo; se ha già un proprietario, paga il doppio del normale affitto.',
      ),
      msg(
        "Sosta in campagna: avanza fino all'Acquedotto Antico o al Frantoio Storico (il più vicino). Se è libero puoi comprarlo; se ha già un proprietario, tira i dadi e paga 10 volte il risultato in Fiorini.",
      ),
      msg('Partenza per il Nord: vai alla Freccia del Nord. (Se passi da Piazza Grande, incassa 200 Fiorini).'),
    ],
    chest: [
      msg('Vai a Piazza Grande! (Incassi 200 Fiorini).'),
      msg(
        'Ingorgo! Finisci direttamente in Bloccato nel Traffico senza passare da Piazza Grande e senza incassare i 200 Fiorini.',
      ),
      msg(
        'Pass ZTL (Esci gratis da Bloccato nel Traffico): conserva questa carta finché non ti serve (puoi anche venderla).',
      ),
      msg('Errore di cassa in banca: incassa 200 Fiorini.'),
      msg('Spese per una visita medica: paga 50 Fiorini.'),
      msg("Vendita di una bottiglia d'annata: incassa 50 Fiorini."),
      msg('Compleanno in piazza: ricevi 10 Fiorini da ogni altro giocatore.'),
      msg('Rimborso sul biglietto del treno: incassa 20 Fiorini.'),
      msg('Corso di cucina regionale: paga 50 Fiorini.'),
      msg("Eredità di un'antica dimora di famiglia: incassa 100 Fiorini."),
      msg('Secondo posto alla sagra del borgo: incassa 10 Fiorini.'),
      msg(
        "Lavori di manutenzione straordinaria: paga 40 Fiorini per ogni Trattoria e 115 Fiorini per ogni Palazzo d'Epoca che possiedi.",
      ),
      msg('La tua foto al tramonto è virale: incassa 100 Fiorini.'),
      msg('Spese per rifare gli infissi storici: paga 100 Fiorini.'),
      msg('Consulenza per un evento in piazza: incassa 25 Fiorini.'),
      msg('Ritorna al Vicolo del Borgo (senza incassare i 200 Fiorini di Piazza Grande).'),
    ],
  },
  pawns: 8,
};

export const BOARD_RENT_THEMES: Readonly<Record<BoardRentThemeId, BoardRentTheme>> = { classic, italy };

export const isBoardRentTheme = (id: unknown): id is BoardRentThemeId =>
  typeof id === 'string' && Object.hasOwn(BOARD_RENT_THEMES, id);
