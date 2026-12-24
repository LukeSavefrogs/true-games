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
  name: deck === 'chance' ? msg('Chance') : msg('Chest'),
});

export const BOARD_RENT_SQUARES: readonly BoardRentSquare[] = [
  { kind: 'start', name: msg('Go!') },
  street('Vicolo Corto', 'brown', 60, 50, 2, 10, 30, 90, 160, 250),
  card('chest'),
  street('Vicolo Stretto', 'brown', 60, 50, 4, 20, 60, 180, 320, 450),
  { kind: 'tax', name: msg('Basic tax'), amount: 200 },
  station(msg('North Station')),
  street('Corso Europa', 'sky', 100, 50, 6, 30, 90, 270, 400, 550),
  card('chance'),
  street('Via delle Rose', 'sky', 100, 50, 6, 30, 90, 270, 400, 550),
  street('Viale dei Platani', 'sky', 120, 50, 8, 40, 100, 300, 450, 600),
  { kind: 'jail', name: msg('Prison / Just passing by') },
  street('Via Marconi', 'pink', 140, 100, 10, 50, 150, 450, 625, 750),
  utility(msg('Electric Company')),
  street('Corso Roma', 'pink', 140, 100, 10, 50, 150, 450, 625, 750),
  street('Piazza del Sole', 'pink', 160, 100, 12, 60, 180, 500, 700, 900),
  station(msg('South Station')),
  street('Piazza Cavour', 'orange', 180, 100, 14, 70, 200, 550, 750, 950),
  card('chest'),
  street('Via Milano', 'orange', 180, 100, 14, 70, 200, 550, 750, 950),
  street('Corso Garibaldi', 'orange', 200, 100, 16, 80, 220, 600, 800, 1000),
  { kind: 'parking', name: msg('Free parking') },
  street('Corso Vittorio', 'red', 220, 150, 18, 90, 250, 700, 875, 1050),
  card('chance'),
  street('Via Firenze', 'red', 220, 150, 18, 90, 250, 700, 875, 1050),
  street('Piazza Venezia', 'red', 240, 150, 20, 100, 300, 750, 925, 1100),
  station(msg('East Station')),
  street('Piazza Duomo', 'yellow', 260, 150, 22, 110, 330, 800, 975, 1150),
  street('Viale dei Fiori', 'yellow', 260, 150, 22, 110, 330, 800, 975, 1150),
  utility(msg('Water Company')),
  street('Corso Italia', 'yellow', 280, 150, 24, 120, 360, 850, 1025, 1200),
  { kind: 'goToJail', name: msg('Go to prison') },
  street('Via Torino', 'green', 300, 200, 26, 130, 390, 900, 1100, 1275),
  street('Corso Dante', 'green', 300, 200, 26, 130, 390, 900, 1100, 1275),
  card('chest'),
  street('Viale della Libertà', 'green', 320, 200, 28, 150, 450, 1000, 1200, 1400),
  station(msg('West Station')),
  card('chance'),
  street('Viale dei Pini', 'blue', 350, 200, 35, 175, 500, 1100, 1300, 1500),
  { kind: 'tax', name: msg('Luxury tax'), amount: 100 },
  street('Piazza della Vittoria', 'blue', 400, 200, 50, 200, 600, 1400, 1700, 2000),
];

/** What a card does to who draws it. */
export type BoardRentEffect =
  /** Money from the bank (or to it, when negative). */
  | { kind: 'cash'; amount: number }
  /** Money from every other player. */
  | { kind: 'collect'; amount: number }
  /** Money to every other player. */
  | { kind: 'treat'; amount: number }
  /** Pays the bank for each house and hotel owned. */
  | { kind: 'repairs'; house: number; hotel: number }
  /** Forward to a square, collecting at the start. */
  | { kind: 'goTo'; to: number }
  /** Forward to the next station, where the rent is double. */
  | { kind: 'nextStation' }
  /** Forward to the next utility, where the rent is 10 times a new throw of the dice. */
  | { kind: 'nextUtility' }
  /** Back to a square, without collecting at the start. */
  | { kind: 'backTo'; to: number }
  | { kind: 'back'; steps: number }
  | { kind: 'jail' }
  /** A card to keep, to leave the prison. */
  | { kind: 'free' };

export interface BoardRentCard {
  text: string;
  effect: BoardRentEffect;
}

/** Games in progress keep the cards by index: add new ones at the end. */
export const BOARD_RENT_CARDS: Readonly<Record<BoardRentDeck, readonly BoardRentCard[]>> = {
  chance: [
    { text: msg('Move on to Go! and collect $200.'), effect: { kind: 'goTo', to: 0 } },
    { text: msg('Go to prison, without passing Go!'), effect: { kind: 'jail' } },
    { text: msg('Get out of prison free: keep it or trade it.'), effect: { kind: 'free' } },
    { text: msg('Move on to Via Marconi.'), effect: { kind: 'goTo', to: 11 } },
    { text: msg('Move on to Piazza della Vittoria.'), effect: { kind: 'goTo', to: 39 } },
    {
      text: msg("Move on to the next station: if it's someone else's, you pay double rent."),
      effect: { kind: 'nextStation' },
    },
    { text: msg('Go back 3 squares.'), effect: { kind: 'back', steps: 3 } },
    { text: msg('Speeding fine: pay $15.'), effect: { kind: 'cash', amount: -15 } },
    { text: msg('Bank dividends: receive $50.'), effect: { kind: 'cash', amount: 50 } },
    {
      text: msg('Renovation work: pay $25 for each house and $100 for each hotel.'),
      effect: { kind: 'repairs', house: 25, hotel: 100 },
    },
    {
      text: msg('You are elected chair of the round: pay each player $50.'),
      effect: { kind: 'treat', amount: 50 },
    },
    { text: msg('A loan is paid back to you: receive $150.'), effect: { kind: 'cash', amount: 150 } },
    { text: msg('Move on to Piazza Venezia.'), effect: { kind: 'goTo', to: 24 } },
    {
      text: msg("Move on to the next station: if it's someone else's, you pay double rent."),
      effect: { kind: 'nextStation' },
    },
    {
      text: msg(
        'Move on to the next utility: if somebody else owns it, you throw the dice and pay 10 times the result.',
      ),
      effect: { kind: 'nextUtility' },
    },
    { text: msg('Move on to North Station.'), effect: { kind: 'goTo', to: 5 } },
  ],
  chest: [
    { text: msg('Move on to Go! and collect $200.'), effect: { kind: 'goTo', to: 0 } },
    { text: msg('Go to prison, without passing Go!'), effect: { kind: 'jail' } },
    { text: msg('Get out of prison free: keep it or trade it.'), effect: { kind: 'free' } },
    { text: msg('Bank error in your favor: receive $200.'), effect: { kind: 'cash', amount: 200 } },
    { text: msg('Medical visit: pay $50.'), effect: { kind: 'cash', amount: -50 } },
    { text: msg('Sale of shares: receive $50.'), effect: { kind: 'cash', amount: 50 } },
    { text: msg("It's your birthday: receive $10 from each player."), effect: { kind: 'collect', amount: 10 } },
    { text: msg('Tax refund: receive $20.'), effect: { kind: 'cash', amount: 20 } },
    { text: msg('School fees: pay $50.'), effect: { kind: 'cash', amount: -50 } },
    { text: msg('Unexpected inheritance: receive $100.'), effect: { kind: 'cash', amount: 100 } },
    { text: msg('Second place in the design contest: receive $10.'), effect: { kind: 'cash', amount: 10 } },
    {
      text: msg('Road maintenance: pay $40 for each house and $115 for each hotel.'),
      effect: { kind: 'repairs', house: 40, hotel: 115 },
    },
    { text: msg('Your life insurance matures: collect $100.'), effect: { kind: 'cash', amount: 100 } },
    { text: msg('Hospital bill: pay $100.'), effect: { kind: 'cash', amount: -100 } },
    { text: msg('Consultancy fee: collect $25.'), effect: { kind: 'cash', amount: 25 } },
    { text: msg('Go back to Vicolo Corto, without passing Go!'), effect: { kind: 'backTo', to: 1 } },
  ],
};
