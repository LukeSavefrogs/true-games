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
  FlaskConical,
  Gem,
  Ghost,
  Gift,
  HandCoins,
  Headphones,
  Hotel,
  House,
  IceCreamCone,
  Joystick,
  Landmark,
  Lightbulb,
  Luggage,
  MapPinOff,
  MonitorX,
  Motorbike,
  Orbit,
  Pizza,
  Plane,
  Rabbit,
  ReceiptText,
  Rocket,
  Sailboat,
  Save,
  ScrollText,
  Server,
  Shield,
  Ship,
  ShoppingCart,
  Signpost,
  Siren,
  Skull,
  Squirrel,
  Star,
  Ticket,
  TrafficCone,
  TrainFront,
  TrainFrontTunnel,
  TramFront,
  Truck,
  Turtle,
  Wheat,
  Wrench,
  Zap,
} from 'lucide-react';
import { createContext, useContext, type ReactNode } from 'react';
import { tr } from '../../i18n';
import { ArcadeCabinet, ArcadeHall, Handheld, PixelMushroom, Token } from './ArcadeIcons';
import { AcornCoin, BrambleWeb, ForestScene, Glade, LanternArch, SpellWand, WaxSeal } from './ForestArt';
import {
  Acorn,
  AntiqueKey,
  Beehive,
  Cobweb,
  Firefly,
  Ford,
  Fox,
  Hedgehog,
  IvyArch,
  Lantern as ForestLantern,
  MushroomHouse,
  OakLeaf,
  Owl,
  Porcini,
  TreeHouse,
  WaterWheel,
  WoodenBridge,
} from './ForestIcons';
import {
  Aqueduct,
  Espresso,
  LiraCoin,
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
import { AperitivoScene, FountainScene, HillsScene, TownStamp, TrafficScene } from './ItalyScene';
import { BurntCake, CakeCastle, CandyArch, ChocolateDrop, CocoaCup, GlassCase, ShopStamp } from './SweetArt';
import { CreamPuff, Cupcake, CupcakeShop, Macaron, RollingPin, Teaspoon, WeddingCake, Whisk } from './SweetIcons';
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
  /** `fill` is a path to colour too, where the lines of the icon leave the figure open. */
  pawns: readonly { icon: GameIcon; name: () => string; fill?: string }[];
  house: GameIcon;
  hotel: GameIcon;
  decks: Record<BoardRentDeck, GameIcon>;
  /** Icon of a square, if it has one. */
  square: (at: number) => GameIcon | null;
  /** Next to who is in prison, and on its square if it has no icon. */
  jail?: GameIcon;
  /** Behind the decks and the dice, in the middle of the board. */
  scene?: ReactNode;
  /** Class of the drawing under the name of a street, on its contract. */
  motif?: (at: number) => string | undefined;
  /** Stamp on the contract of a property. */
  stamp?: (name: string) => ReactNode;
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
    { icon: Cat, name: () => t`Cat` },
    { icon: Car, name: () => t`Car` },
    { icon: Dog, name: () => t`Dog`, fill: 'M10 5.3a8 8 0 0 1 4 0l5.5 6.2h-15z' },
    { icon: Bird, name: () => t`Bird` },
    { icon: Sailboat, name: () => t`Boat` },
    { icon: Rabbit, name: () => t`Bunny` },
    { icon: Turtle, name: () => t`Turtle` },
    { icon: Rocket, name: () => t`Rocket` },
    { icon: Squirrel, name: () => t`Squirrel` },
    { icon: Plane, name: () => t`Plane` },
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
      level === BOARD_RENT_HOTEL ? t`hotel` : plural(level, { 0: 'no houses', one: '# house', other: '# houses' }),
    hotel: () => t`hotel`,
    houses: (n) => t`houses: ${n}`,
    withHouses: (n) => plural(n, { one: 'With # house', other: 'With # houses' }),
    withHotel: () => t`With a hotel`,
    withStations: (n) => plural(n, { one: 'With # station', other: 'With # stations' }),
    buildCost: (amount) => t`House / hotel cost: ${amount} each`,
    eachBuilding: (amount) => t`Each house or hotel: ${amount}`,
    buildEvenly: () =>
      t`Build evenly: first one house on each property of the group, then the second. After 4 houses comes the hotel. Selling gives back half the cost.`,
    buildWhereStopped: () =>
      t`You can only build on the property where you have just stopped, if you own the whole group. After 4 houses comes the hotel. Selling gives back half the cost.`,
    raiseHint: () =>
      t`Choose the houses to sell and the properties to mortgage: it all happens at once. To mortgage a group, sell all its houses first.`,
    keepHouse: (name) => t`Keep the house on ${name}`,
    housesSold: (n) => plural(n, { one: '# house sold', other: '# houses sold' }),
    debtHint: (missing, worth) => t`You're ${missing} short: sell houses or mortgage. You can raise ${worth} in all.`,
    salary: (name, amount) => t`${name}: past Go!, +${amount}`,
    inJail: () => t`In prison`,
    youInJail: () => t`You're in prison`,
    ownerInJail: () => t`owner in prison: no rent`,
    noRent: () => t`in prison, no rent is due`,
    spared: (name, square, owner) => t`${name}: no rent for ${square}, ${owner} in prison`,
    jailed: (name) => t`${name}: to prison`,
    stuck: (name, [a, b]) => t`${name}: dice ${a}+${b}, still in prison`,
    freed: (name, how) =>
      how === 'double'
        ? t`${name}: out of prison with a double`
        : how === 'fee'
          ? t`${name}: out of prison by paying`
          : t`${name}: out of prison with the card`,
    jailFee: () => t`Getting out of prison`,
    freeCards: () => t`Get out of prison free cards`,
    freeCardsCount: (cards) => t`Get out of prison free cards: ${cards}`,
    freeCardsOf: (title) => t`${title}: get out of prison free cards`,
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
  30: BurntCake,
  35: ShoppingCart,
  38: ReceiptText,
};

const sweets = skin('sweets', {
  className: 'sweets',
  pawns: [
    { icon: Whisk, name: () => t`Whisk` },
    { icon: RollingPin, name: () => t`Rolling pin` },
    { icon: Cupcake, name: () => t`Cupcake` },
    { icon: Macaron, name: () => t`Macaron` },
    { icon: Teaspoon, name: () => t`Teaspoon` },
    { icon: ChefHat, name: () => t`Chef's hat` },
    { icon: CakeSlice, name: () => t`Slice of cake` },
    { icon: CreamPuff, name: () => t`Cream puff` },
  ],
  house: CupcakeShop,
  hotel: WeddingCake,
  decks: { chance: Cupcake, chest: BookHeart },
  square: (at) => SWEETS_SQUARES[at] ?? null,
  jail: GlassCase,
  scene: <CakeCastle />,
  stamp: () => <ShopStamp />,
  sounds: {
    buy: { name: 'sweetsBell' },
    salary: { name: 'sweetsOven' },
    pay: { name: 'sweetsCereal' },
    jailed: { name: 'sweetsFridge' },
    build: { name: 'sweetsMixer' },
    sell: { name: 'sweetsMixer' },
    trade: { name: 'sweetsCork' },
    bankrupt: { name: 'sweetsPlate' },
  },
  money: (amount) => plural(amount, { one: '# Drop', other: '# Drops' }),
  price: (amount) => (
    <span className="br-drops">
      {amount}
      <ChocolateDrop />
    </span>
  ),
  coin: <ChocolateDrop size={16} />,
  words: {
    level: (level) =>
      level === BOARD_RENT_HOTEL
        ? t`3-tier Wedding Cake`
        : plural(level, { 0: 'no Cupcakes', one: '# Cupcake', other: '# Cupcakes' }),
    hotel: () => t`3-tier Wedding Cake`,
    houses: (n) => t`Cupcakes: ${n}`,
    withHouses: (n) => plural(n, { one: 'With # Cupcake', other: 'With # Cupcakes' }),
    withHotel: () => t`With a 3-tier Wedding Cake`,
    withStations: (n) => plural(n, { one: 'With # delivery vehicle', other: 'With # delivery vehicles' }),
    buildCost: (amount) => t`Cost of a Cupcake / Wedding Cake: ${amount} each`,
    eachBuilding: (amount) => t`Each Cupcake or Wedding Cake: ${amount}`,
    buildEvenly: () =>
      t`Build evenly: first one Cupcake on every property of the group, then the second. After 4 Cupcakes comes the 3-tier Wedding Cake. Selling gives back half of the cost.`,
    buildWhereStopped: () =>
      t`You can build only on the property where you have just stopped, if you own the whole group. After 4 Cupcakes comes the 3-tier Wedding Cake. Selling gives back half of the cost.`,
    raiseHint: () =>
      t`Choose the Cupcakes to sell and the properties to mortgage: it all happens together. To mortgage a group, first sell all of its Cupcakes.`,
    keepHouse: (name) => t`Keep the Cupcake on ${name}`,
    housesSold: (n) => plural(n, { one: '# Cupcake sold', other: '# Cupcakes sold' }),
    debtHint: (missing, worth) =>
      t`You are ${missing} short: sell Cupcakes or mortgage. You can raise ${worth} in all.`,
    salary: (name, amount) => t`${name}: passing the Oven Opening, +${amount}`,
    inJail: () => t`In the Fridge`,
    youInJail: () => t`You are in the Fridge`,
    ownerInJail: () => t`owner in the Fridge: no rent`,
    noRent: () => t`in the Fridge, no rent to pay`,
    spared: (name, square, owner) => t`${name}: no rent for ${square}, ${owner} in the Fridge`,
    jailed: (name) => t`${name}: in the Fridge`,
    stuck: (name, [a, b]) => t`${name}: dice ${a}+${b}, still in the Fridge`,
    freed: (name, how) =>
      how === 'double'
        ? t`${name}: out of the Fridge with a double`
        : how === 'fee'
          ? t`${name}: out of the Fridge by paying`
          : t`${name}: out of the Fridge with the card`,
    jailFee: () => t`Leaving the Fridge`,
    freeCards: () => t`Defrosting passes`,
    freeCardsCount: (cards) => t`Defrosting passes: ${cards}`,
    freeCardsOf: (title) => t`${title}: Defrosting passes`,
  },
  errors: {
    'Sell the houses of the group first': () => t`First sell the Cupcakes of the group`,
    'There are no houses to sell': () => t`There are no Cupcakes to sell`,
    "There's already a hotel": () => t`There is already a Wedding Cake`,
    "You don't have enough money": () => t`You don't have enough Drops`,
    "There isn't enough money for the trade": () => t`There aren't enough Drops for the trade`,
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
    { icon: Handheld, name: () => t`Handheld console` },
    { icon: Ghost, name: () => t`Retro ghost` },
    { icon: Rocket, name: () => t`Spaceship` },
    { icon: PixelMushroom, name: () => t`Pixel mushroom` },
    { icon: Save, name: () => t`Floppy disk` },
    { icon: Headphones, name: () => t`Headphones` },
    { icon: Dice5, name: () => t`Glowing die` },
  ],
  house: ArcadeCabinet,
  hotel: ArcadeHall,
  decks: { chance: Bug, chest: Star },
  square: (at) => ARCADE_SQUARES[at] ?? (BOARD_RENT_SQUARES[at].kind === 'station' ? Orbit : null),
  jail: Skull,
  money: (amount) => plural(amount, { one: '# Token', other: '# Tokens' }),
  price: (amount) => (
    <span className="br-drops">
      {amount}
      <Token />
    </span>
  ),
  coin: <Token size={16} />,
  sounds: { trade: { name: 'arcadeTrade' }, bankrupt: { name: 'arcadeBankrupt' } },
  words: {
    level: (level) =>
      level === BOARD_RENT_HOTEL
        ? t({ message: 'Arcade', context: 'theme' })
        : plural(level, { 0: 'no Cabinets', one: '# Cabinet', other: '# Cabinets' }),
    hotel: () => t({ message: 'Arcade', context: 'theme' }),
    houses: (n) => t`Cabinets: ${n}`,
    withHouses: (n) => plural(n, { one: 'With # Cabinet', other: 'With # Cabinets' }),
    withHotel: () => t`With Arcade`,
    withStations: (n) => plural(n, { one: 'With # Warp Zone', other: 'With # Warp Zones' }),
    buildCost: (amount) => t`Cabinet / Arcade cost: ${amount} each`,
    eachBuilding: (amount) => t`Each Cabinet or Arcade: ${amount}`,
    buildEvenly: () =>
      t`Build evenly: first one Cabinet on each property of the group, then the second. After 4 Cabinets comes the Arcade. When you sell you get half the cost back.`,
    buildWhereStopped: () =>
      t`You can only build on the property where you have just stopped, if you own the whole group. After 4 Cabinets comes the Arcade. When you sell you get half the cost back.`,
    raiseHint: () =>
      t`Choose the Cabinets to sell and the properties to mortgage: it all happens together. To mortgage a group, first sell all its Cabinets.`,
    keepHouse: (name) => t`Keep the Cabinet on ${name}`,
    housesSold: (n) => plural(n, { one: '# Cabinet sold', other: '# Cabinets sold' }),
    debtHint: (missing, worth) =>
      t`You are ${missing} short: sell Cabinets or mortgage. You can raise ${worth} in all.`,
    salary: (name, amount) => t`${name}: passed START!, +${amount}`,
    inJail: () => t`In Game Over`,
    youInJail: () => t`You are in Game Over`,
    ownerInJail: () => t`owner in Game Over: no rent`,
    noRent: () => t`in Game Over, no rent to pay`,
    spared: (name, square, owner) => t`${name}: no rent for ${square}, ${owner} in Game Over`,
    jailed: (name) => t`${name}: in Game Over`,
    stuck: (name, [a, b]) => t`${name}: dice ${a}+${b}, still in Game Over`,
    freed: (name, how) =>
      how === 'double'
        ? t`${name}: out of Game Over with a double`
        : how === 'fee'
          ? t`${name}: paid to get out of Game Over`
          : t`${name}: out of Game Over with the card`,
    jailFee: () => t`Way out of Game Over`,
    freeCards: () => t`Extra Lives`,
    freeCardsCount: (cards) => t`Extra Lives: ${cards}`,
    freeCardsOf: (title) => t`${title}: Extra Lives`,
  },
  errors: {
    'Sell the houses of the group first': () => t`First sell the Cabinets of the group`,
    'There are no houses to sell': () => t`There are no Cabinets to sell`,
    "There's already a hotel": () => t`There is already an Arcade`,
    "You don't have enough money": () => t`You don't have enough Tokens`,
    "There isn't enough money for the trade": () => t`There aren't enough Tokens for the trade`,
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
    { icon: Lantern, name: () => t`Red lantern` },
    { icon: ManekiNeko, name: () => t`Lucky cat` },
    { icon: Matcha, name: () => t`Cup of matcha` },
    { icon: Ramen, name: () => t`Bowl of ramen` },
    { icon: Fan, name: () => t`Fan` },
    { icon: Crane, name: () => t`Origami crane` },
    { icon: Torii, name: () => t`Torii gate` },
    { icon: Sushi, name: () => t`Sushi` },
  ],
  house: RamenStall,
  hotel: NeonTower,
  decks: { chance: BulletTrainFront, chest: ScrollText },
  square: (at) => JAPAN_SQUARES[at] ?? (BOARD_RENT_SQUARES[at].kind === 'station' ? BulletTrain : null),
  scene: <FujiScene />,
  jail: MapPinOff,
  sounds: {
    buy: { name: 'japanBuy' },
    salary: { name: 'japanSalary' },
    jump: { name: 'japanJump' },
    bankrupt: { name: 'japanBankrupt' },
  },
  money: (amount) => t`${amount} yen`,
  price: (amount) => (
    <span className="br-drops">
      {amount}
      <Yen />
    </span>
  ),
  coin: <Yen size={16} />,
  // "Lost in the Metro" is the name of a place, as on the board: it fits players of any gender.
  words: {
    level: (level) =>
      level === BOARD_RENT_HOTEL
        ? t`Neon Skyscraper`
        : plural(level, { 0: 'no Ramen Stalls', one: '# Ramen Stall', other: '# Ramen Stalls' }),
    hotel: () => t`Neon Skyscraper`,
    houses: (n) => t`Ramen Stalls: ${n}`,
    withHouses: (n) => plural(n, { one: 'With # Ramen Stall', other: 'With # Ramen Stalls' }),
    withHotel: () => t`With a Neon Skyscraper`,
    withStations: (n) => plural(n, { one: 'With # Bullet Train Line', other: 'With # Bullet Train Lines' }),
    buildCost: (amount) => t`Cost of a Ramen Stall / Neon Skyscraper: ${amount} each`,
    eachBuilding: (amount) => t`Each Ramen Stall or Neon Skyscraper: ${amount}`,
    buildEvenly: () =>
      t`Build evenly: first one Ramen Stall on every property of the group, then the second. After 4 Stalls comes the Neon Skyscraper. Selling gives back half of the cost.`,
    buildWhereStopped: () =>
      t`You can build only on the property where you have just stopped, if you own the whole group. After 4 Ramen Stalls comes the Neon Skyscraper. Selling gives back half of the cost.`,
    raiseHint: () =>
      t`Choose the Ramen Stalls to sell and the properties to mortgage: it all happens together. To mortgage a group, first sell all of its Stalls.`,
    keepHouse: (name) => t`Keep the Ramen Stall on ${name}`,
    housesSold: (n) => plural(n, { one: '# Ramen Stall sold', other: '# Ramen Stalls sold' }),
    debtHint: (missing, worth) =>
      t`You are ${missing} short: sell Ramen Stalls or mortgage. You can raise ${worth} in all.`,
    salary: (name, amount) => t`${name}: passing Central Station, +${amount}`,
    inJail: () => t`Lost in the Metro`,
    youInJail: () => t`You are Lost in the Metro`,
    ownerInJail: () => t`owner Lost in the Metro: no rent`,
    noRent: () => t`Lost in the Metro, no rent to pay`,
    spared: (name, square, owner) => t`${name}: no rent for ${square}, ${owner} Lost in the Metro`,
    jailed: (name) => t`${name}: Lost in the Metro`,
    stuck: (name, [a, b]) => t`${name}: dice ${a}+${b}, still Lost in the Metro`,
    freed: (name, how) =>
      how === 'double'
        ? t`${name}: out of the Metro with a double`
        : how === 'fee'
          ? t`${name}: out of the Metro by paying`
          : t`${name}: out of the Metro with the card`,
    jailFee: () => t`Leaving the Metro`,
    freeCards: () => t`Metro Maps`,
    freeCardsCount: (cards) => t`Metro Maps: ${cards}`,
    freeCardsOf: (title) => t`${title}: Metro Maps`,
  },
  errors: {
    'Sell the houses of the group first': () => t`First sell the Ramen Stalls of the group`,
    'There are no houses to sell': () => t`There are no Ramen Stalls to sell`,
    "There's already a hotel": () => t`There is already a Neon Skyscraper`,
    "You don't have enough money": () => t`You don't have enough yen`,
    "There isn't enough money for the trade": () => t`There aren't enough yen for the trade`,
  },
});

const FOREST_SQUARES: Partial<Record<number, GameIcon>> = {
  0: LanternArch,
  4: Ghost,
  5: WoodenBridge,
  10: BrambleWeb,
  12: WaterWheel,
  15: Firefly,
  20: Glade,
  25: Ford,
  28: Beehive,
  30: SpellWand,
  35: IvyArch,
  38: Shield,
};

/** What grows around each group: undergrowth, damp glades, meadows, old woods or high trails. */
const FOREST_MOTIFS: Readonly<Record<string, string>> = {
  brown: 'fo-berries',
  sky: 'fo-fern',
  pink: 'fo-petals',
  orange: 'fo-fern',
  red: 'fo-oak',
  yellow: 'fo-petals',
  green: 'fo-pine',
  blue: 'fo-oak',
};

const forest = skin('forest', {
  className: 'forest',
  pawns: [
    { icon: Owl, name: () => t`Owl` },
    { icon: Fox, name: () => t`Fox` },
    { icon: Acorn, name: () => t`Acorn` },
    { icon: Porcini, name: () => t`Porcini mushroom` },
    { icon: ForestLantern, name: () => t`Lantern` },
    { icon: OakLeaf, name: () => t`Oak leaf` },
    { icon: AntiqueKey, name: () => t`Antique key` },
    { icon: Hedgehog, name: () => t`Hedgehog` },
  ],
  house: MushroomHouse,
  hotel: TreeHouse,
  decks: { chance: Signpost, chest: FlaskConical },
  square: (at) => FOREST_SQUARES[at] ?? null,
  jail: Cobweb,
  scene: <ForestScene />,
  motif: (at) => {
    const sq = BOARD_RENT_SQUARES[at];
    return sq.kind === 'street' ? FOREST_MOTIFS[sq.group] : undefined;
  },
  stamp: () => <WaxSeal />,
  sounds: {
    jump: { name: 'forestBird' },
    buy: { name: 'forestLeaves' },
    salary: { name: 'forestWater' },
    pay: { name: 'forestNut' },
    jailed: { name: 'forestWeb' },
    build: { name: 'forestNail' },
    sell: { name: 'forestNail' },
    trade: { name: 'forestBag' },
    bankrupt: { name: 'forestCrows' },
  },
  money: (amount) => plural(amount, { one: '# Acorn', other: '# Acorns' }),
  price: (amount) => (
    <span className="br-drops">
      {amount}
      <AcornCoin />
    </span>
  ),
  coin: <AcornCoin size={18} />,
  words: {
    level: (level) =>
      level === BOARD_RENT_HOTEL
        ? t`Tree House`
        : plural(level, { 0: 'no Mushroom Cottages', one: '# Mushroom Cottage', other: '# Mushroom Cottages' }),
    hotel: () => t`Tree House`,
    houses: (n) => t`Mushroom Cottages: ${n}`,
    withHouses: (n) => plural(n, { one: 'With # Mushroom Cottage', other: 'With # Mushroom Cottages' }),
    withHotel: () => t`With Tree House`,
    withStations: (n) => plural(n, { one: 'With # trail or bridge', other: 'With # trails or bridges' }),
    buildCost: (amount) => t`Cost of a Mushroom Cottage / Tree House: ${amount} each`,
    eachBuilding: (amount) => t`Each Mushroom Cottage or Tree House: ${amount}`,
    buildEvenly: () =>
      t`Build evenly: first one Mushroom Cottage on every property of the group, then the second. After 4 Mushroom Cottages comes the Tree House. Selling gives back half of the cost.`,
    buildWhereStopped: () =>
      t`You can build only on the property where you have just stopped, if you own the whole group. After 4 Mushroom Cottages comes the Tree House. Selling gives back half of the cost.`,
    raiseHint: () =>
      t`Choose the Mushroom Cottages to sell and the properties to mortgage: it all happens together. To mortgage a group, first sell all of its Mushroom Cottages.`,
    keepHouse: (name) => t`Keep the Mushroom Cottage on ${name}`,
    housesSold: (n) => plural(n, { one: '# Mushroom Cottage sold', other: '# Mushroom Cottages sold' }),
    debtHint: (missing, worth) =>
      t`You are ${missing} short: sell Mushroom Cottages or mortgage. You can raise ${worth} in all.`,
    salary: (name, amount) => t`${name}: passing the Forest Spring, +${amount}`,
    inJail: () => t`In the Cobweb`,
    youInJail: () => t`You are in the Cobweb`,
    ownerInJail: () => t`owner in the Cobweb: no rent`,
    noRent: () => t`in the Cobweb, no rent to pay`,
    spared: (name, square, owner) => t`${name}: no rent for ${square}, ${owner} in the Cobweb`,
    jailed: (name) => t`${name}: in the Cobweb`,
    stuck: (name, [a, b]) => t`${name}: dice ${a}+${b}, still in the Cobweb`,
    freed: (name, how) =>
      how === 'double'
        ? t`${name}: out of the Cobweb with a double`
        : how === 'fee'
          ? t`${name}: out of the Cobweb by paying`
          : t`${name}: out of the Cobweb with the card`,
    jailFee: () => t`Leaving the Cobweb`,
    freeCards: () => t`Silver scissors`,
    freeCardsCount: (cards) => t`Silver scissors: ${cards}`,
    freeCardsOf: (title) => t`${title}: Silver scissors`,
  },
  errors: {
    'Sell the houses of the group first': () => t`First sell the Mushroom Cottages of the group`,
    'There are no houses to sell': () => t`There are no Mushroom Cottages to sell`,
    "There's already a hotel": () => t`There is already a Tree House`,
    "You don't have enough money": () => t`You don't have enough Acorns`,
    "There isn't enough money for the trade": () => t`There aren't enough Acorns for the trade`,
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

/** Where each street is: by the sea, on the hills, in a city of art or in the north. */
const ITALY_PLACES = {
  sea: [11, 26, 27, 29, 34],
  hills: [1, 6, 8, 9, 31],
  art: [3, 13, 14, 16, 19, 23, 24, 32, 37, 39],
  alps: [18, 21],
};
const ITALY_MOTIFS = new Map(
  Object.entries(ITALY_PLACES).flatMap(([place, squares]) => squares.map((at) => [at, `it-${place}`] as const)),
);

const italy = skin('italy', {
  className: 'italy',
  pawns: [
    { icon: Moka, name: () => t`Moka pot` },
    { icon: Scooter, name: () => t`Vintage scooter` },
    { icon: Gondola, name: () => t`Gondola` },
    { icon: Espresso, name: () => t`Espresso cup` },
    { icon: Pizza, name: () => t`Slice of pizza` },
    { icon: RomanArch, name: () => t`Roman arch` },
    { icon: Lemon, name: () => t`Lemon` },
    { icon: Mandolin, name: () => t`Mandolin` },
    { icon: IceCreamCone, name: () => t`Ice cream cone` },
  ],
  house: Trattoria,
  hotel: Palazzo,
  decks: { chance: TrainFront, chest: Postcard },
  square: (at) => ITALY_SQUARES[at] ?? null,
  scene: <HillsScene />,
  motif: (at) => ITALY_MOTIFS.get(at),
  stamp: (name) => <TownStamp name={name} />,
  jail: TrafficLight,
  money: (amount) => plural(amount, { one: '# Lira', other: '# Lire' }),
  price: (amount) => (
    <span className="br-drops">
      {amount}
      <LiraCoin />
    </span>
  ),
  coin: <LiraCoin size={18} />,
  // "Stuck in Traffic" is the name of a place, as on the board: it fits players of any gender.
  words: {
    level: (level) =>
      level === BOARD_RENT_HOTEL
        ? t`Historic Palace`
        : plural(level, { 0: 'no Trattorias', one: '# Trattoria', other: '# Trattorias' }),
    hotel: () => t`Historic Palace`,
    houses: (n) => t`Trattorias: ${n}`,
    withHouses: (n) => plural(n, { one: 'With # Trattoria', other: 'With # Trattorias' }),
    withHotel: () => t`With Historic Palace`,
    withStations: (n) => plural(n, { one: 'With # Transport', other: 'With # Transports' }),
    buildCost: (amount) => t`Cost of a Trattoria / Historic Palace: ${amount} each`,
    eachBuilding: (amount) => t`Each Trattoria or Historic Palace: ${amount}`,
    buildEvenly: () =>
      t`Build evenly: first one Trattoria on every property of the group, then the second. After 4 Trattorias comes the Historic Palace. Selling gives back half of the cost.`,
    buildWhereStopped: () =>
      t`You can build only on the property where you have just stopped, if you own the whole group. After 4 Trattorias comes the Historic Palace. Selling gives back half of the cost.`,
    raiseHint: () =>
      t`Choose the Trattorias to sell and the properties to mortgage: it all happens together. To mortgage a group, first sell all of its Trattorias.`,
    keepHouse: (name) => t`Keep the Trattoria on ${name}`,
    housesSold: (n) => plural(n, { one: '# Trattoria sold', other: '# Trattorias sold' }),
    debtHint: (missing, worth) =>
      t`You are ${missing} short: sell Trattorias or mortgage. You can raise ${worth} in all.`,
    salary: (name, amount) => t`${name}: passing Piazza Grande, +${amount}`,
    inJail: () => t`Stuck in Traffic`,
    youInJail: () => t`You are Stuck in Traffic`,
    ownerInJail: () => t`owner Stuck in Traffic: no rent`,
    noRent: () => t`Stuck in Traffic, no rent to pay`,
    spared: (name, square, owner) => t`${name}: no rent for ${square}, ${owner} Stuck in Traffic`,
    jailed: (name) => t`${name}: Stuck in Traffic`,
    stuck: (name, [a, b]) => t`${name}: dice ${a}+${b}, still Stuck in Traffic`,
    freed: (name, how) =>
      how === 'double'
        ? t`${name}: out of the Traffic with a double`
        : how === 'fee'
          ? t`${name}: out of the Traffic by paying`
          : t`${name}: out of the Traffic with the card`,
    jailFee: () => t`Leaving the Traffic`,
    freeCards: () => t`City Centre Passes`,
    freeCardsCount: (cards) => t`City Centre Passes: ${cards}`,
    freeCardsOf: (title) => t`${title}: City Centre Passes`,
  },
  errors: {
    'Sell the houses of the group first': () => t`First sell the Trattorias of the group`,
    'There are no houses to sell': () => t`There are no Trattorias to sell`,
    "There's already a hotel": () => t`There is already a Historic Palace`,
    "You don't have enough money": () => t`You don't have enough Lire`,
    "There isn't enough money for the trade": () => t`There aren't enough Lire for the trade`,
  },
  sounds: {
    jump: { name: 'italyJump', volume: 0.7 },
    build: { name: 'italyBuild' },
    sell: { name: 'italyBuild' },
    trade: { name: 'italyTrade' },
    bankrupt: { name: 'italyBankrupt' },
    salary: { name: 'italySalary' },
    jailed: { name: 'italyJailed' },
  },
});

const SKINS: Readonly<Record<BoardRentThemeId, BoardRentSkin>> = { classic, sweets, arcade, japan, forest, italy };

/** Games started before the themes have none. */
export const skinOf = (theme: BoardRentThemeId | undefined) => SKINS[theme ?? 'classic'];

export const SkinContext = createContext(classic);
export const useSkin = () => useContext(SkinContext);
