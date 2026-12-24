import { ph, plural, t } from '@lingui/core/macro';
import {
  BOARD_RENT_HOTEL,
  BOARD_RENT_SQUARES,
  BOARD_RENT_THEMES,
  type BoardRentDeck,
  type BoardRentThemeId,
} from '@veroplay/shared';
import {
  Armchair,
  Bike,
  Bird,
  BookHeart,
  Bug,
  CakeSlice,
  Candy,
  Car,
  Cat,
  ChefHat,
  CircleParking,
  CircleQuestionMark,
  ClockAlert,
  Dice5,
  Dog,
  Droplets,
  Fish,
  Flag,
  Flame,
  Gem,
  Ghost,
  Gift,
  HandCoins,
  Headphones,
  Hotel,
  House,
  Joystick,
  Landmark,
  Lightbulb,
  MapPinOff,
  MonitorX,
  Motorbike,
  Orbit,
  Plane,
  Rabbit,
  ReceiptText,
  Rocket,
  Sailboat,
  Save,
  ScrollText,
  Server,
  ShoppingCart,
  Siren,
  Skull,
  Squirrel,
  Star,
  Ticket,
  TrainFront,
  Truck,
  Turtle,
  Wheat,
  Wrench,
  Zap,
} from 'lucide-react';
import { createContext, useContext, type ReactNode } from 'react';
import { tr } from '../../i18n';
import { ArcadeCabinet, ArcadeHall, Handheld, PixelMushroom, Token } from './ArcadeIcons';
import { CakeCastle, CandyArch, ChocolateCoin, CocoaCup, GlassCase } from './SweetArt';
import { CreamPuff, Cupcake, Macaron, RollingPin, Teaspoon, WeddingCake, Whisk } from './SweetIcons';
import {
  BulletTrain,
  BulletTrainFront,
  Crane,
  Fan,
  Yen,
  Lantern,
  ManekiNeko,
  Matcha,
  NeonTower,
  Onsen,
  Ramen,
  RamenStall,
  Sushi,
  Torii,
} from './JapanIcons';
import { FujiScene, MetroScene, StationScene, ZenScene } from './JapanScene';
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
  /** Next to who is in prison, and on its square if it has no icon. */
  jail?: GameIcon;
  /** Behind the decks and the dice, in the middle of the board. */
  scene?: ReactNode;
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

const SWEETS_SQUARES: Partial<Record<number, GameIcon>> = {
  0: CandyArch,
  4: Candy,
  5: Truck,
  12: Wheat,
  15: Bike,
  20: CocoaCup,
  25: Motorbike,
  28: Candy,
  30: Flame,
  35: ShoppingCart,
  38: ReceiptText,
};

const sweets = skin('sweets', {
  className: 'sweets',
  pawns: [
    { icon: Whisk, name: () => t`Frusta` },
    { icon: RollingPin, name: () => t`Mattarello` },
    { icon: Cupcake, name: () => t`Cupcake` },
    { icon: Macaron, name: () => t`Macaron` },
    { icon: Teaspoon, name: () => t`Cucchiaino` },
    { icon: ChefHat, name: () => t`Cappello da chef` },
    { icon: CakeSlice, name: () => t`Fetta di torta` },
    { icon: CreamPuff, name: () => t`Bignè` },
  ],
  house: Cupcake,
  hotel: WeddingCake,
  decks: { chance: Cupcake, chest: BookHeart },
  square: (at) => SWEETS_SQUARES[at] ?? null,
  jail: GlassCase,
  scene: <CakeCastle />,
  money: (amount) => plural(amount, { one: '# Goccia', other: '# Gocce' }),
  price: (amount) => (
    <span className="br-drops">
      {amount}
      <ChocolateCoin />
    </span>
  ),
  coin: <ChocolateCoin size={16} />,
  words: {
    level: (level) =>
      level === BOARD_RENT_HOTEL
        ? t`Torta nuziale a 3 piani`
        : plural(level, { 0: 'nessun Cupcake', one: '# Cupcake', other: '# Cupcake' }),
    hotel: () => t`Torta nuziale a 3 piani`,
    houses: (n) => t`Cupcake: ${n}`,
    withHouses: (n) => plural(n, { one: 'Con # Cupcake', other: 'Con # Cupcake' }),
    withHotel: () => t`Con Torta nuziale a 3 piani`,
    withStations: (n) => plural(n, { one: 'Con # mezzo di consegna', other: 'Con # mezzi di consegna' }),
    buildCost: (amount) => t`Costo Cupcake / Torta nuziale: ${amount} ciascuno`,
    eachBuilding: (amount) => t`Ogni Cupcake o Torta nuziale: ${amount}`,
    buildEvenly: () =>
      t`Costruisci in modo uniforme: prima un Cupcake su ogni proprietà del gruppo, poi il secondo. Dopo 4 Cupcake viene la Torta nuziale a 3 piani. Vendendo riprendi metà del costo.`,
    buildWhereStopped: () =>
      t`Puoi costruire solo sulla proprietà dove ti sei appena fermato, se hai tutto il gruppo. Dopo 4 Cupcake viene la Torta nuziale a 3 piani. Vendendo riprendi metà del costo.`,
    raiseHint: () =>
      t`Scegli i Cupcake da vendere e le proprietà da ipotecare: si fa tutto insieme. Per ipotecare un gruppo, prima vendi tutti i suoi Cupcake.`,
    keepHouse: (name) => t`Tieni il Cupcake su ${name}`,
    housesSold: (n) => plural(n, { one: '# Cupcake venduto', other: '# Cupcake venduti' }),
    debtHint: (missing, worth) => t`Ti mancano ${missing}: vendi Cupcake o ipoteca. Puoi ricavare in tutto ${worth}.`,
    salary: (name, amount) => t`${name}: passaggio dall'Apertura Forno, +${amount}`,
    inJail: () => t`Nel Frigo`,
    youInJail: () => t`Sei nel Frigo`,
    ownerInJail: () => t`proprietario nel Frigo: niente affitto`,
    noRent: () => t`nel Frigo, non si paga affitto`,
    spared: (name, square, owner) => t`${name}: niente affitto per ${square}, ${owner} nel Frigo`,
    jailed: (name) => t`${name}: nel Frigo`,
    stuck: (name, [a, b]) => t`${name}: dadi ${a}+${b}, ancora nel Frigo`,
    freed: (name, how) =>
      how === 'double'
        ? t`${name}: fuori dal Frigo con un doppio`
        : how === 'fee'
          ? t`${name}: fuori dal Frigo a pagamento`
          : t`${name}: fuori dal Frigo con la carta`,
    jailFee: () => t`Uscita dal Frigo`,
    freeCards: () => t`Pass di sbrinamento`,
    freeCardsCount: (cards) => t`Pass di sbrinamento: ${cards}`,
    freeCardsOf: (title) => t`${title}: Pass di sbrinamento`,
  },
  errors: {
    'Prima vendi le case del gruppo': () => t`Prima vendi i Cupcake del gruppo`,
    'Non ci sono case da vendere': () => t`Non ci sono Cupcake da vendere`,
    "C'è già un albergo": () => t`C'è già una Torta nuziale`,
    'Non hai abbastanza soldi': () => t`Non hai abbastanza Gocce`,
    'Non ci sono abbastanza soldi per lo scambio': () => t`Non ci sono abbastanza Gocce per lo scambio`,
  },
});

const ARCADE_SQUARES: Partial<Record<number, GameIcon>> = {
  0: Token,
  4: Wrench,
  12: Zap,
  20: Armchair,
  28: Server,
  30: MonitorX,
  38: Ticket,
};

const arcade = skin('arcade', {
  className: 'arcade',
  pawns: [
    { icon: Joystick, name: () => t`Joystick` },
    { icon: Handheld, name: () => t`Console portatile` },
    { icon: Ghost, name: () => t`Fantasma retro` },
    { icon: Rocket, name: () => t`Astronave` },
    { icon: PixelMushroom, name: () => t`Fungo pixel` },
    { icon: Save, name: () => t`Floppy disk` },
    { icon: Headphones, name: () => t`Cuffie` },
    { icon: Dice5, name: () => t`Dado luminoso` },
  ],
  house: ArcadeCabinet,
  hotel: ArcadeHall,
  decks: { chance: Bug, chest: Star },
  square: (at) => ARCADE_SQUARES[at] ?? (BOARD_RENT_SQUARES[at].kind === 'station' ? Orbit : null),
  jail: Skull,
  money: (amount) => plural(amount, { one: '# Gettone', other: '# Gettoni' }),
  price: (amount) => (
    <span className="br-drops">
      {amount}
      <Token />
    </span>
  ),
  coin: <Token size={16} />,
  words: {
    level: (level) =>
      level === BOARD_RENT_HOTEL
        ? t`Sala Giochi`
        : plural(level, { 0: 'nessun Cabinato', one: '# Cabinato', other: '# Cabinati' }),
    hotel: () => t`Sala Giochi`,
    houses: (n) => t`Cabinati: ${n}`,
    withHouses: (n) => plural(n, { one: 'Con # Cabinato', other: 'Con # Cabinati' }),
    withHotel: () => t`Con Sala Giochi`,
    withStations: (n) => plural(n, { one: 'Con # Warp Zone', other: 'Con # Warp Zone' }),
    buildCost: (amount) => t`Costo Cabinato / Sala Giochi: ${amount} ciascuno`,
    eachBuilding: (amount) => t`Ogni Cabinato o Sala Giochi: ${amount}`,
    buildEvenly: () =>
      t`Costruisci in modo uniforme: prima un Cabinato su ogni proprietà del gruppo, poi il secondo. Dopo 4 Cabinati viene la Sala Giochi. Vendendo riprendi metà del costo.`,
    buildWhereStopped: () =>
      t`Puoi costruire solo sulla proprietà dove ti sei appena fermato, se hai tutto il gruppo. Dopo 4 Cabinati viene la Sala Giochi. Vendendo riprendi metà del costo.`,
    raiseHint: () =>
      t`Scegli i Cabinati da vendere e le proprietà da ipotecare: si fa tutto insieme. Per ipotecare un gruppo, prima vendi tutti i suoi Cabinati.`,
    keepHouse: (name) => t`Tieni il Cabinato su ${name}`,
    housesSold: (n) => plural(n, { one: '# Cabinato venduto', other: '# Cabinati venduti' }),
    debtHint: (missing, worth) => t`Ti mancano ${missing}: vendi Cabinati o ipoteca. Puoi ricavare in tutto ${worth}.`,
    salary: (name, amount) => t`${name}: passaggio dallo START!, +${amount}`,
    inJail: () => t`In Game Over`,
    youInJail: () => t`Sei in Game Over`,
    ownerInJail: () => t`proprietario in Game Over: niente affitto`,
    noRent: () => t`in Game Over, non si paga affitto`,
    spared: (name, square, owner) => t`${name}: niente affitto per ${square}, ${owner} in Game Over`,
    jailed: (name) => t`${name}: in Game Over`,
    stuck: (name, [a, b]) => t`${name}: dadi ${a}+${b}, ancora in Game Over`,
    freed: (name, how) =>
      how === 'double'
        ? t`${name}: fuori dal Game Over con un doppio`
        : how === 'fee'
          ? t`${name}: fuori dal Game Over a pagamento`
          : t`${name}: fuori dal Game Over con la carta`,
    jailFee: () => t`Uscita dal Game Over`,
    freeCards: () => t`Vite Extra`,
    freeCardsCount: (cards) => t`Vite Extra: ${cards}`,
    freeCardsOf: (title) => t`${title}: Vite Extra`,
  },
  errors: {
    'Prima vendi le case del gruppo': () => t`Prima vendi i Cabinati del gruppo`,
    'Non ci sono case da vendere': () => t`Non ci sono Cabinati da vendere`,
    "C'è già un albergo": () => t`C'è già una Sala Giochi`,
    'Non hai abbastanza soldi': () => t`Non hai abbastanza Gettoni`,
    'Non ci sono abbastanza soldi per lo scambio': () => t`Non ci sono abbastanza Gettoni per lo scambio`,
  },
});

const JAPAN_SQUARES: Partial<Record<number, GameIcon>> = {
  0: StationScene,
  4: HandCoins,
  10: MetroScene,
  12: Fish,
  20: ZenScene,
  28: Onsen,
  30: ClockAlert,
  38: Car,
};

const japan = skin('japan', {
  className: 'japan',
  pawns: [
    { icon: Lantern, name: () => t`Lanterna rossa` },
    { icon: ManekiNeko, name: () => t`Gatto portafortuna` },
    { icon: Matcha, name: () => t`Tazza di matcha` },
    { icon: Ramen, name: () => t`Ciotola di ramen` },
    { icon: Fan, name: () => t`Ventaglio` },
    { icon: Crane, name: () => t`Origami gru` },
    { icon: Torii, name: () => t`Porta torii` },
    { icon: Sushi, name: () => t`Sushi` },
  ],
  house: RamenStall,
  hotel: NeonTower,
  decks: { chance: BulletTrainFront, chest: ScrollText },
  square: (at) => JAPAN_SQUARES[at] ?? (BOARD_RENT_SQUARES[at].kind === 'station' ? BulletTrain : null),
  scene: <FujiScene />,
  jail: MapPinOff,
  money: (amount) => t`${amount} yen`,
  price: (amount) => (
    <span className="br-drops">
      {amount}
      <Yen />
    </span>
  ),
  coin: <Yen size={16} />,
  // "Smarrito nella Metro" is the name of a place, as on the board: it fits players of any gender.
  words: {
    level: (level) =>
      level === BOARD_RENT_HOTEL
        ? t`Grattacielo Neon`
        : plural(level, { 0: 'nessun Chiosco di Ramen', one: '# Chiosco di Ramen', other: '# Chioschi di Ramen' }),
    hotel: () => t`Grattacielo Neon`,
    houses: (n) => t`Chioschi di Ramen: ${n}`,
    withHouses: (n) => plural(n, { one: 'Con # Chiosco di Ramen', other: 'Con # Chioschi di Ramen' }),
    withHotel: () => t`Con Grattacielo Neon`,
    withStations: (n) =>
      plural(n, { one: 'Con # Linea del Treno Proiettile', other: 'Con # Linee del Treno Proiettile' }),
    buildCost: (amount) => t`Costo Chiosco di Ramen / Grattacielo Neon: ${amount} ciascuno`,
    eachBuilding: (amount) => t`Ogni Chiosco di Ramen o Grattacielo Neon: ${amount}`,
    buildEvenly: () =>
      t`Costruisci in modo uniforme: prima un Chiosco di Ramen su ogni proprietà del gruppo, poi il secondo. Dopo 4 Chioschi viene il Grattacielo Neon. Vendendo riprendi metà del costo.`,
    buildWhereStopped: () =>
      t`Puoi costruire solo sulla proprietà dove ti sei appena fermato, se hai tutto il gruppo. Dopo 4 Chioschi di Ramen viene il Grattacielo Neon. Vendendo riprendi metà del costo.`,
    raiseHint: () =>
      t`Scegli i Chioschi di Ramen da vendere e le proprietà da ipotecare: si fa tutto insieme. Per ipotecare un gruppo, prima vendi tutti i suoi Chioschi.`,
    keepHouse: (name) => t`Tieni il Chiosco di Ramen su ${name}`,
    housesSold: (n) => plural(n, { one: '# Chiosco di Ramen venduto', other: '# Chioschi di Ramen venduti' }),
    debtHint: (missing, worth) =>
      t`Ti mancano ${missing}: vendi Chioschi di Ramen o ipoteca. Puoi ricavare in tutto ${worth}.`,
    salary: (name, amount) => t`${name}: passaggio dalla Stazione Centrale, +${amount}`,
    inJail: () => t`In Smarrito nella Metro`,
    youInJail: () => t`Sei in Smarrito nella Metro`,
    ownerInJail: () => t`proprietario in Smarrito nella Metro: niente affitto`,
    noRent: () => t`in Smarrito nella Metro, non si paga affitto`,
    spared: (name, square, owner) => t`${name}: niente affitto per ${square}, ${owner} in Smarrito nella Metro`,
    jailed: (name) => t`${name}: in Smarrito nella Metro`,
    stuck: (name, [a, b]) => t`${name}: dadi ${a}+${b}, ancora in Smarrito nella Metro`,
    freed: (name, how) =>
      how === 'double'
        ? t`${name}: fuori dalla Metro con un doppio`
        : how === 'fee'
          ? t`${name}: fuori dalla Metro a pagamento`
          : t`${name}: fuori dalla Metro con la carta`,
    jailFee: () => t`Uscita dalla Metro`,
    freeCards: () => t`Mappe della Metro`,
    freeCardsCount: (cards) => t`Mappe della Metro: ${cards}`,
    freeCardsOf: (title) => t`${title}: Mappe della Metro`,
  },
  errors: {
    'Prima vendi le case del gruppo': () => t`Prima vendi i Chioschi di Ramen del gruppo`,
    'Non ci sono case da vendere': () => t`Non ci sono Chioschi di Ramen da vendere`,
    "C'è già un albergo": () => t`C'è già un Grattacielo Neon`,
    'Non hai abbastanza soldi': () => t`Non hai abbastanza yen`,
    'Non ci sono abbastanza soldi per lo scambio': () => t`Non ci sono abbastanza yen per lo scambio`,
  },
});

const SKINS: Readonly<Record<BoardRentThemeId, BoardRentSkin>> = { classic, sweets, arcade, japan };

/** Games started before the themes have none. */
export const skinOf = (theme: BoardRentThemeId | undefined) => SKINS[theme ?? 'classic'];

export const SkinContext = createContext(classic);
export const useSkin = () => useContext(SkinContext);
