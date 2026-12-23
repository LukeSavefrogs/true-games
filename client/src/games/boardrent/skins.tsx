import { ph, plural, t } from '@lingui/core/macro';
import {
  BOARD_RENT_HOTEL,
  BOARD_RENT_SQUARES,
  BOARD_RENT_THEMES,
  type BoardRentDeck,
  type BoardRentThemeId,
} from '@veroplay/shared';
import {
  Amphora,
  Bird,
  Car,
  Cat,
  CircleParking,
  CircleQuestionMark,
  Dog,
  Droplets,
  Flag,
  Gem,
  Gift,
  Hotel,
  House,
  IceCreamCone,
  Landmark,
  Lightbulb,
  Luggage,
  Pizza,
  Plane,
  Rabbit,
  Rocket,
  Sailboat,
  Ship,
  Siren,
  Squirrel,
  TrafficCone,
  TrainFront,
  TrainFrontTunnel,
  TramFront,
  Turtle,
} from 'lucide-react';
import { createContext, useContext, type ComponentType, type ReactNode } from 'react';
import { tr } from '../../i18n';
import {
  Aqueduct,
  Fiorino,
  Gondola,
  Lemon,
  Mandolin,
  Moka,
  Palazzo,
  Postcard,
  RomanArch,
  Scooter,
  TollGate,
  TrafficLight,
  Trattoria,
} from './ItalyIcons';
import { AperitivoScene, FountainScene, HillsScene, TrafficScene } from './ItalyScene';
import type { GameIcon } from './themeIcon';

/*
 * The look and the words of each theme. Names of squares and texts of cards
 * are in shared (`boardrent-themes.ts`); the colours in boardrent.css, under
 * the class of the theme. For a new theme add it there and in `SKINS`.
 */

/** Texts naming houses, hotels, stations, the prison or the start. */
interface Words {
  /** "3 houses" or "hotel". */
  level: (level: number) => string;
  hotel: () => string;
  /** For who can't see the board. */
  houses: (n: number) => string;
  withHouses: (n: number) => string;
  withHotel: () => string;
  withStations: (n: number) => string;
  buildCost: (amount: string) => string;
  eachBuilding: (amount: string) => string;
  buildEvenly: () => string;
  buildWhereStopped: () => string;
  raiseHint: () => string;
  keepHouse: (name: string) => string;
  housesSold: (n: number) => string;
  debtHint: (missing: string, worth: string) => string;
  salary: (name: string, amount: string) => string;
  inJail: () => string;
  youInJail: () => string;
  ownerInJail: () => string;
  noRent: () => string;
  spared: (name: string, square: string, owner: string) => string;
  jailed: (name: string) => string;
  stuck: (name: string, dice: readonly [number, number]) => string;
  freed: (name: string, how: 'double' | 'fee' | 'card') => string;
  jailFee: () => string;
  freeCards: () => string;
  freeCardsCount: (cards: number) => string;
  freeCardsOf: (title: string) => string;
}

interface Look {
  /** On the table and on its windows, for the colours. */
  className: string;
  pawns: readonly { icon: GameIcon; name: () => string }[];
  house: GameIcon;
  hotel: GameIcon;
  decks: Record<BoardRentDeck, GameIcon>;
  /** Icon of a square, if it has one. */
  square: (at: number) => GameIcon | null;
  /** Behind the decks and the dice. */
  scene?: ComponentType;
  /** Next to who is in prison, and on its square if it has no icon. */
  jail?: GameIcon;
  /** An amount of money, in a text. */
  money: (amount: number) => string;
  /** The same where there is little room: the squares and the list of the players. */
  price: (amount: number) => ReactNode;
  /** Before an amount to write. */
  coin: ReactNode;
  words: Words;
  /** Errors of the rules said in other words, by their text. */
  errors?: Readonly<Record<string, () => string>>;
}

export interface BoardRentSkin extends Look {
  squareName: (at: number) => string;
  deckName: (deck: BoardRentDeck) => string;
  cardText: (deck: BoardRentDeck, card: number) => string;
  errorText: (error: string) => string;
}

function skin(id: BoardRentThemeId, look: Look): BoardRentSkin {
  const { squares, cards } = BOARD_RENT_THEMES[id];
  const squareName = (at: number) => tr(squares[at]);
  return {
    ...look,
    squareName,
    // A deck is called as its squares.
    deckName: (deck) => squareName(BOARD_RENT_SQUARES.findIndex((sq) => sq.kind === 'card' && sq.deck === deck)),
    cardText: (deck, card) => tr(cards[deck][card]),
    errorText: (error) => look.errors?.[error]?.() ?? tr(error),
  };
}

const dollars = (amount: number) => `$${amount}`;

const CLASSIC_SQUARES: Partial<Record<number, GameIcon>> = {
  0: Flag,
  4: Landmark,
  12: Lightbulb,
  20: CircleParking,
  28: Droplets,
  30: Siren,
  38: Gem,
};

const classic = skin('classic', {
  className: '',
  pawns: [
    { icon: Cat, name: () => t`Gatto` },
    { icon: Car, name: () => t`Auto` },
    { icon: Dog, name: () => t`Cane` },
    { icon: Bird, name: () => t`Uccello` },
    { icon: Sailboat, name: () => t`Barca` },
    { icon: Rabbit, name: () => t`Coniglio` },
    { icon: Turtle, name: () => t`Tartaruga` },
    { icon: Rocket, name: () => t`Razzo` },
    { icon: Squirrel, name: () => t`Scoiattolo` },
    { icon: Plane, name: () => t`Aereo` },
  ],
  house: House,
  hotel: Hotel,
  decks: { chance: CircleQuestionMark, chest: Gift },
  square: (at) => CLASSIC_SQUARES[at] ?? (BOARD_RENT_SQUARES[at].kind === 'station' ? TrainFront : null),
  // Amounts are written the same way everywhere, as on the cards.
  money: dollars,
  price: dollars,
  coin: '$',
  words: {
    level: (level) =>
      level === BOARD_RENT_HOTEL ? t`albergo` : plural(level, { 0: 'nessuna casa', one: '# casa', other: '# case' }),
    hotel: () => t`albergo`,
    houses: (n) => t`case: ${n}`,
    withHouses: (n) => plural(n, { one: 'Con # casa', other: 'Con # case' }),
    withHotel: () => t`Con albergo`,
    withStations: (n) => plural(n, { one: 'Con # stazione', other: 'Con # stazioni' }),
    buildCost: (amount) => t`Costo casa / albergo: ${amount} ciascuno`,
    eachBuilding: (amount) => t`Ogni casa o albergo: ${amount}`,
    buildEvenly: () =>
      t`Costruisci in modo uniforme: prima una casa su ogni proprietà del gruppo, poi la seconda. Dopo 4 case viene l'albergo. Vendendo riprendi metà del costo.`,
    buildWhereStopped: () =>
      t`Puoi costruire solo sulla proprietà dove ti sei appena fermato, se hai tutto il gruppo. Dopo 4 case viene l'albergo. Vendendo riprendi metà del costo.`,
    raiseHint: () =>
      t`Scegli le case da vendere e le proprietà da ipotecare: si fa tutto insieme. Per ipotecare un gruppo, prima vendi tutte le sue case.`,
    keepHouse: (name) => t`Tieni la casa su ${name}`,
    housesSold: (n) => plural(n, { one: '# casa venduta', other: '# case vendute' }),
    debtHint: (missing, worth) => t`Ti mancano ${missing}: vendi case o ipoteca. Puoi ricavare in tutto ${worth}.`,
    salary: (name, amount) => t`${name}: passaggio dal Via!, +${amount}`,
    inJail: () => t`In prigione`,
    youInJail: () => t`Sei in prigione`,
    ownerInJail: () => t`proprietario in prigione: niente affitto`,
    noRent: () => t`in prigione, non si paga affitto`,
    spared: (name, square, owner) => t`${name}: niente affitto per ${square}, ${owner} in prigione`,
    jailed: (name) => t`${name}: in prigione`,
    stuck: (name, [a, b]) => t`${name}: dadi ${a}+${b}, ancora in prigione`,
    freed: (name, how) =>
      how === 'double'
        ? t`${name}: fuori di prigione con un doppio`
        : how === 'fee'
          ? t`${name}: fuori di prigione a pagamento`
          : t`${name}: fuori di prigione con la carta`,
    jailFee: () => t`Uscita di prigione`,
    freeCards: () => t`Uscite gratis di prigione`,
    freeCardsCount: (cards) => t`Uscite gratis di prigione: ${cards}`,
    freeCardsOf: (title) => t`${title}: uscite gratis di prigione`,
  },
});

const ITALY_SQUARES: Partial<Record<number, GameIcon>> = {
  0: FountainScene,
  4: Luggage,
  5: TrainFront,
  10: TrafficScene,
  12: Aqueduct,
  15: TrainFrontTunnel,
  20: AperitivoScene,
  25: TramFront,
  28: Amphora,
  30: TrafficCone,
  35: Ship,
  38: TollGate,
};

const italy = skin('italy', {
  className: 'italy',
  pawns: [
    { icon: Moka, name: () => t`Moka del caffè` },
    { icon: Scooter, name: () => t`Scooter d'epoca` },
    { icon: Gondola, name: () => t`Gondola` },
    { icon: Pizza, name: () => t`Fetta di pizza` },
    { icon: RomanArch, name: () => t`Arco romano` },
    { icon: Lemon, name: () => t`Limone` },
    { icon: Mandolin, name: () => t`Mandolino` },
    { icon: IceCreamCone, name: () => t`Cono gelato` },
  ],
  house: Trattoria,
  hotel: Palazzo,
  decks: { chance: TrainFront, chest: Postcard },
  square: (at) => ITALY_SQUARES[at] ?? null,
  scene: HillsScene,
  jail: TrafficLight,
  money: (amount) => plural(amount, { one: '# Fiorino', other: '# Fiorini' }),
  price: (amount) => (
    <span className="br-drops">
      {amount}
      <Fiorino />
    </span>
  ),
  coin: <Fiorino size={18} />,
  // "Bloccato nel Traffico" is the name of a place, as on the board: it fits players of any gender.
  words: {
    level: (level) =>
      level === BOARD_RENT_HOTEL
        ? t`Palazzo d'Epoca`
        : plural(level, { 0: 'nessuna Trattoria', one: '# Trattoria', other: '# Trattorie' }),
    hotel: () => t`Palazzo d'Epoca`,
    houses: (n) => t`Trattorie: ${n}`,
    withHouses: (n) => plural(n, { one: 'Con # Trattoria', other: 'Con # Trattorie' }),
    withHotel: () => t`Con Palazzo d'Epoca`,
    withStations: (n) => plural(n, { one: 'Con # Trasporto', other: 'Con # Trasporti' }),
    buildCost: (amount) => t`Costo Trattoria / Palazzo d'Epoca: ${amount} ciascuno`,
    eachBuilding: (amount) => t`Ogni Trattoria o Palazzo d'Epoca: ${amount}`,
    buildEvenly: () =>
      t`Costruisci in modo uniforme: prima una Trattoria su ogni proprietà del gruppo, poi la seconda. Dopo 4 Trattorie viene il Palazzo d'Epoca. Vendendo riprendi metà del costo.`,
    buildWhereStopped: () =>
      t`Puoi costruire solo sulla proprietà dove ti sei appena fermato, se hai tutto il gruppo. Dopo 4 Trattorie viene il Palazzo d'Epoca. Vendendo riprendi metà del costo.`,
    raiseHint: () =>
      t`Scegli le Trattorie da vendere e le proprietà da ipotecare: si fa tutto insieme. Per ipotecare un gruppo, prima vendi tutte le sue Trattorie.`,
    keepHouse: (name) => t`Tieni la Trattoria su ${name}`,
    housesSold: (n) => plural(n, { one: '# Trattoria venduta', other: '# Trattorie vendute' }),
    debtHint: (missing, worth) => t`Ti mancano ${missing}: vendi Trattorie o ipoteca. Puoi ricavare in tutto ${worth}.`,
    salary: (name, amount) => t`${name}: passaggio da Piazza Grande, +${amount}`,
    inJail: () => t`In Bloccato nel Traffico`,
    youInJail: () => t`Sei in Bloccato nel Traffico`,
    ownerInJail: () => t`proprietario in Bloccato nel Traffico: niente affitto`,
    noRent: () => t`in Bloccato nel Traffico, non si paga affitto`,
    spared: (name, square, owner) => t`${name}: niente affitto per ${square}, ${owner} in Bloccato nel Traffico`,
    jailed: (name) => t`${name}: in Bloccato nel Traffico`,
    stuck: (name, [a, b]) => t`${name}: dadi ${a}+${b}, ancora in Bloccato nel Traffico`,
    freed: (name, how) =>
      how === 'double'
        ? t`${name}: fuori dal Traffico con un doppio`
        : how === 'fee'
          ? t`${name}: fuori dal Traffico a pagamento`
          : t`${name}: fuori dal Traffico con la carta`,
    jailFee: () => t`Uscita dal Traffico`,
    freeCards: () => t`Pass ZTL`,
    freeCardsCount: (cards) => t`Pass ZTL: ${cards}`,
    freeCardsOf: (title) => t`${title}: Pass ZTL`,
  },
  errors: {
    'Prima vendi le case del gruppo': () => t`Prima vendi le Trattorie del gruppo`,
    'Non ci sono case da vendere': () => t`Non ci sono Trattorie da vendere`,
    "C'è già un albergo": () => t`C'è già un Palazzo d'Epoca`,
    'Non hai abbastanza soldi': () => t`Non hai abbastanza Fiorini`,
    'Non ci sono abbastanza soldi per lo scambio': () => t`Non ci sono abbastanza Fiorini per lo scambio`,
  },
});

const SKINS: Readonly<Record<BoardRentThemeId, BoardRentSkin>> = { classic, italy };

/** Games started before the themes have none. */
export const skinOf = (theme: BoardRentThemeId | undefined) => SKINS[theme ?? 'classic'];

export const SkinContext = createContext(classic);
export const useSkin = () => useContext(SkinContext);
