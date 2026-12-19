import { msg } from '../i18n';

/*
 * The board and the cards of Board Rent: 40 squares, numbered from the start
 * in the direction of play. Street names are proper names, the same in every
 * language; every other text is translated.
 */

export type BoardRentGroup = 'brown' | 'sky' | 'pink' | 'orange' | 'red' | 'yellow' | 'green' | 'blue';

export interface BoardRentStreet {
  kind: 'street';
  name: string;
  group: BoardRentGroup;
  price: number;
  /** Cost of each house, and of the hotel. */
  build: number;
  /** Rent of the land alone, then with 1–4 houses and the hotel. */
  rent: readonly [number, number, number, number, number, number];
}

export type BoardRentDeck = 'chance' | 'chest';

export type BoardRentSquare =
  | BoardRentStreet
  | { kind: 'station' | 'utility'; name: string; price: number }
  | { kind: 'tax'; name: string; amount: number }
  | { kind: 'card'; name: string; deck: BoardRentDeck }
  | { kind: 'start' | 'jail' | 'parking' | 'goToJail'; name: string };

/** A square that can be bought. */
export type BoardRentProperty = Extract<BoardRentSquare, { price: number }>;

const street = (
  name: string,
  group: BoardRentGroup,
  price: number,
  build: number,
  ...rent: [number, number, number, number, number, number]
): BoardRentStreet => ({ kind: 'street', name, group, price, build, rent });
const station = (name: string) => ({ kind: 'station' as const, name, price: 200 });
const utility = (name: string) => ({ kind: 'utility' as const, name, price: 150 });
const card = (deck: BoardRentDeck) => ({
  kind: 'card' as const,
  deck,
  name: deck === 'chance' ? msg('Imprevisti') : msg('Probabilità'),
});

export const BOARD_RENT_SQUARES: readonly BoardRentSquare[] = [
  { kind: 'start', name: msg('Via!') },
  street('Vicolo Corto', 'brown', 60, 50, 2, 10, 30, 90, 160, 250),
  card('chest'),
  street('Vicolo Stretto', 'brown', 60, 50, 4, 20, 60, 180, 320, 450),
  { kind: 'tax', name: msg('Tassa base'), amount: 200 },
  station(msg('Stazione Nord')),
  street('Corso Europa', 'sky', 100, 50, 6, 30, 90, 270, 400, 550),
  card('chance'),
  street('Via dei Tigli', 'sky', 100, 50, 6, 30, 90, 270, 400, 550),
  street('Via delle Rose', 'sky', 120, 50, 8, 40, 100, 300, 450, 600),
  { kind: 'jail', name: msg('Prigione') },
  street('Via Marconi', 'pink', 140, 100, 10, 50, 150, 450, 625, 750),
  utility(msg('Società Elettrica')),
  street('Corso Roma', 'pink', 140, 100, 10, 50, 150, 450, 625, 750),
  street('Via Puccini', 'pink', 160, 100, 12, 60, 180, 500, 700, 900),
  station(msg('Stazione Sud')),
  street('Piazza Cavour', 'orange', 180, 100, 14, 70, 200, 550, 750, 950),
  card('chest'),
  street('Via Manzoni', 'orange', 180, 100, 14, 70, 200, 550, 750, 950),
  street('Via Milano', 'orange', 200, 100, 16, 80, 220, 600, 800, 1000),
  { kind: 'parking', name: msg('Parcheggio gratuito') },
  street('Corso Vittorio', 'red', 220, 150, 18, 90, 250, 700, 875, 1050),
  card('chance'),
  street('Corso Garibaldi', 'red', 220, 150, 18, 90, 250, 700, 875, 1050),
  street('Via Roma', 'red', 240, 150, 20, 100, 300, 750, 925, 1100),
  station(msg('Stazione Est')),
  street('Piazza Duomo', 'yellow', 260, 150, 22, 110, 330, 800, 975, 1150),
  street('Via Mazzini', 'yellow', 260, 150, 22, 110, 330, 800, 975, 1150),
  utility(msg('Società Acquedotto')),
  street('Viale dei Fiori', 'yellow', 280, 150, 24, 120, 360, 850, 1025, 1200),
  { kind: 'goToJail', name: msg('Vai in prigione') },
  street('Via Torino', 'green', 300, 200, 26, 130, 390, 900, 1100, 1275),
  street('Via Napoli', 'green', 300, 200, 26, 130, 390, 900, 1100, 1275),
  card('chest'),
  street('Corso Cavour', 'green', 320, 200, 28, 150, 450, 1000, 1200, 1400),
  station(msg('Stazione Ovest')),
  card('chance'),
  street('Viale dei Pini', 'blue', 350, 200, 35, 175, 500, 1100, 1300, 1500),
  { kind: 'tax', name: msg('Tassa di lusso'), amount: 100 },
  street('Piazza della Vittoria', 'blue', 400, 200, 50, 200, 600, 1400, 1700, 2000),
];

/** What a card does to who draws it. */
export type BoardRentEffect =
  /** Money from the bank (or to it, when negative). */
  | { kind: 'cash'; amount: number }
  /** Money from every other player. */
  | { kind: 'collect'; amount: number }
  /** Pays the bank for each house and hotel owned. */
  | { kind: 'repairs'; house: number; hotel: number }
  /** Forward to a square, collecting at the start. */
  | { kind: 'goTo'; to: number }
  /** Forward to the next station. */
  | { kind: 'nextStation' }
  | { kind: 'back'; steps: number }
  | { kind: 'jail' }
  /** A card to keep, to leave the prison. */
  | { kind: 'free' };

export interface BoardRentCard {
  text: string;
  effect: BoardRentEffect;
}

export const BOARD_RENT_CARDS: Readonly<Record<BoardRentDeck, readonly BoardRentCard[]>> = {
  chance: [
    { text: msg('Uscita gratis di prigione: conservala finché ti serve.'), effect: { kind: 'free' } },
    { text: msg('Multa per divieto di sosta: paga $15.'), effect: { kind: 'cash', amount: -15 } },
    { text: msg('Avanza fino al Via! e ritira $200.'), effect: { kind: 'goTo', to: 0 } },
    { text: msg('Ti hanno colto sul fatto: vai in prigione.'), effect: { kind: 'jail' } },
    { text: msg('Hai sbagliato strada: torna indietro di 3 caselle.'), effect: { kind: 'back', steps: 3 } },
    { text: msg('Il treno sta per partire: avanza fino alla prossima stazione.'), effect: { kind: 'nextStation' } },
    { text: msg('Appuntamento in Via Puccini: avanza fin lì.'), effect: { kind: 'goTo', to: 14 } },
    { text: msg('Shopping in Via Roma: avanza fin lì.'), effect: { kind: 'goTo', to: 24 } },
    { text: msg('Invito a cena in Piazza della Vittoria: avanza fin lì.'), effect: { kind: 'goTo', to: 39 } },
    {
      text: msg('Lavori in corso: paga $25 per ogni casa e $100 per ogni albergo.'),
      effect: { kind: 'repairs', house: 25, hotel: 100 },
    },
    { text: msg('Il tuo investimento ha reso bene: ricevi $50.'), effect: { kind: 'cash', amount: 50 } },
    { text: msg('Hai vinto un concorso di acquerelli: ricevi $150.'), effect: { kind: 'cash', amount: 150 } },
  ],
  chest: [
    { text: msg('Uscita gratis di prigione: conservala finché ti serve.'), effect: { kind: 'free' } },
    { text: msg('Eredità inaspettata: ricevi $100.'), effect: { kind: 'cash', amount: 100 } },
    { text: msg('È il tuo compleanno: ricevi $10 da ogni giocatore.'), effect: { kind: 'collect', amount: 10 } },
    { text: msg('Errore della banca a tuo favore: ricevi $200.'), effect: { kind: 'cash', amount: 200 } },
    { text: msg('Visita dal dentista: paga $50.'), effect: { kind: 'cash', amount: -50 } },
    { text: msg('Hai venduto la vecchia bicicletta: ricevi $45.'), effect: { kind: 'cash', amount: 45 } },
    { text: msg('Rimborso delle tasse: ricevi $20.'), effect: { kind: 'cash', amount: 20 } },
    { text: msg('Retta della scuola: paga $100.'), effect: { kind: 'cash', amount: -100 } },
    { text: msg('Secondo posto alla gara di torte: ricevi $25.'), effect: { kind: 'cash', amount: 25 } },
    { text: msg('Controllo a sorpresa: vai in prigione.'), effect: { kind: 'jail' } },
    { text: msg('Torna a casa: avanza fino al Via! e ritira $200.'), effect: { kind: 'goTo', to: 0 } },
    {
      text: msg('Tetti da rifare: paga $40 per ogni casa e $115 per ogni albergo.'),
      effect: { kind: 'repairs', house: 40, hotel: 115 },
    },
  ],
};
