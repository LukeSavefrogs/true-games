import { ph, plural, t } from '@lingui/core/macro';
import {
  BOARD_RENT_HOTEL,
  BOARD_RENT_SQUARES,
  BOARD_RENT_THEMES,
  type BoardRentDeck,
  type BoardRentThemeId,
} from '@veroplay/shared';
import {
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
  Landmark,
  Lightbulb,
  Plane,
  Rabbit,
  Rocket,
  Sailboat,
  Siren,
  Squirrel,
  TrainFront,
  Turtle,
} from 'lucide-react';
import { createContext, useContext, type ReactNode } from 'react';
import { tr } from '../../i18n';
import { DEFAULT_SOUNDS, type BoardRentSounds } from './sounds';
import type { GameIcon } from './themeIcon';

/*
 * The look, the words and the sounds of each theme. Names of squares and texts of cards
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
  /** In place of the bars of the prison. */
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
  /** Sounds in place of the default ones (names from audio/sfx.ts), each with its own volume. */
  sounds?: Partial<BoardRentSounds>;
}

export interface BoardRentSkin extends Look {
  sounds: BoardRentSounds;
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
    sounds: { ...DEFAULT_SOUNDS, ...look.sounds },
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

const SKINS: Readonly<Record<BoardRentThemeId, BoardRentSkin>> = { classic };

/** Games started before the themes have none. */
export const skinOf = (theme: BoardRentThemeId | undefined) => SKINS[theme ?? 'classic'];

export const SkinContext = createContext(classic);
export const useSkin = () => useContext(SkinContext);
