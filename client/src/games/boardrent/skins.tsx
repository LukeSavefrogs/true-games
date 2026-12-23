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
  FlaskConical,
  Gem,
  Ghost,
  Gift,
  Hotel,
  House,
  Landmark,
  Lightbulb,
  Plane,
  Rabbit,
  Rocket,
  Sailboat,
  Shield,
  Signpost,
  Siren,
  Squirrel,
  TrainFront,
  Turtle,
} from 'lucide-react';
import { createContext, useContext, type ComponentType, type ReactNode } from 'react';
import { tr } from '../../i18n';
import { AcornCoin, BrambleWeb, ForestScene, Glade, LanternArch, SpellWand } from './ForestArt';
import {
  Acorn,
  Beehive,
  Cobweb,
  Firefly,
  Ford,
  Fox,
  Hedgehog,
  IvyArch,
  Lantern,
  MapleLeaf,
  Mushroom,
  MushroomHouse,
  Owl,
  TreeHouse,
  Wand,
  WaterWheel,
  WoodenBridge,
} from './ForestIcons';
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
  /** In place of the bars of the prison. */
  jail?: GameIcon;
  /** The same on its square, where there is room for more. */
  jailSquare?: GameIcon;
  /** Behind what is in the middle of the board. */
  Scene?: ComponentType;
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

const FOREST_SQUARES: Partial<Record<number, GameIcon>> = {
  0: LanternArch,
  4: Ghost,
  5: WoodenBridge,
  12: WaterWheel,
  15: Firefly,
  20: Glade,
  25: Ford,
  28: Beehive,
  30: SpellWand,
  35: IvyArch,
  38: Shield,
};

const forest = skin('forest', {
  className: 'forest',
  pawns: [
    { icon: Owl, name: () => t`Gufo` },
    { icon: Fox, name: () => t`Volpe` },
    { icon: Acorn, name: () => t`Ghianda` },
    { icon: Mushroom, name: () => t`Fungo rosso` },
    { icon: Lantern, name: () => t`Lanterna` },
    { icon: MapleLeaf, name: () => t`Foglia d'acero` },
    { icon: Wand, name: () => t`Bacchetta di legno` },
    { icon: Hedgehog, name: () => t`Riccio` },
  ],
  house: MushroomHouse,
  hotel: TreeHouse,
  decks: { chance: Signpost, chest: FlaskConical },
  square: (at) => FOREST_SQUARES[at] ?? null,
  jail: Cobweb,
  jailSquare: BrambleWeb,
  Scene: ForestScene,
  money: (amount) => plural(amount, { one: '# Ghianda', other: '# Ghiande' }),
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
        ? t`Casa sull'Albero`
        : plural(level, { 0: 'nessun Fungo Casetta', one: '# Fungo Casetta', other: '# Funghi Casette' }),
    hotel: () => t`Casa sull'Albero`,
    houses: (n) => t`Funghi Casette: ${n}`,
    withHouses: (n) => plural(n, { one: 'Con # Fungo Casetta', other: 'Con # Funghi Casette' }),
    withHotel: () => t`Con Casa sull'Albero`,
    withStations: (n) => plural(n, { one: 'Con # sentiero o ponte', other: 'Con # sentieri o ponti' }),
    buildCost: (amount) => t`Costo Fungo Casetta / Casa sull'Albero: ${amount} ciascuno`,
    eachBuilding: (amount) => t`Ogni Fungo Casetta o Casa sull'Albero: ${amount}`,
    buildEvenly: () =>
      t`Costruisci in modo uniforme: prima un Fungo Casetta su ogni proprietà del gruppo, poi il secondo. Dopo 4 Funghi Casette viene la Casa sull'Albero. Vendendo riprendi metà del costo.`,
    buildWhereStopped: () =>
      t`Puoi costruire solo sulla proprietà dove ti sei appena fermato, se hai tutto il gruppo. Dopo 4 Funghi Casette viene la Casa sull'Albero. Vendendo riprendi metà del costo.`,
    raiseHint: () =>
      t`Scegli i Funghi Casette da vendere e le proprietà da ipotecare: si fa tutto insieme. Per ipotecare un gruppo, prima vendi tutti i suoi Funghi Casette.`,
    keepHouse: (name) => t`Tieni il Fungo Casetta su ${name}`,
    housesSold: (n) => plural(n, { one: '# Fungo Casetta venduto', other: '# Funghi Casette venduti' }),
    debtHint: (missing, worth) =>
      t`Ti mancano ${missing}: vendi Funghi Casette o ipoteca. Puoi ricavare in tutto ${worth}.`,
    salary: (name, amount) => t`${name}: passaggio dalla Sorgente del Bosco, +${amount}`,
    inJail: () => t`Nella Ragnatela`,
    youInJail: () => t`Sei nella Ragnatela`,
    ownerInJail: () => t`proprietario nella Ragnatela: niente affitto`,
    noRent: () => t`nella Ragnatela, non si paga affitto`,
    spared: (name, square, owner) => t`${name}: niente affitto per ${square}, ${owner} nella Ragnatela`,
    jailed: (name) => t`${name}: nella Ragnatela`,
    stuck: (name, [a, b]) => t`${name}: dadi ${a}+${b}, ancora nella Ragnatela`,
    freed: (name, how) =>
      how === 'double'
        ? t`${name}: fuori dalla Ragnatela con un doppio`
        : how === 'fee'
          ? t`${name}: fuori dalla Ragnatela a pagamento`
          : t`${name}: fuori dalla Ragnatela con la carta`,
    jailFee: () => t`Uscita dalla Ragnatela`,
    freeCards: () => t`Forbici d'argento`,
    freeCardsCount: (cards) => t`Forbici d'argento: ${cards}`,
    freeCardsOf: (title) => t`${title}: Forbici d'argento`,
  },
  errors: {
    'Prima vendi le case del gruppo': () => t`Prima vendi i Funghi Casette del gruppo`,
    'Non ci sono case da vendere': () => t`Non ci sono Funghi Casette da vendere`,
    "C'è già un albergo": () => t`C'è già una Casa sull'Albero`,
    'Non hai abbastanza soldi': () => t`Non hai abbastanza Ghiande`,
    'Non ci sono abbastanza soldi per lo scambio': () => t`Non ci sono abbastanza Ghiande per lo scambio`,
  },
});

const SKINS: Readonly<Record<BoardRentThemeId, BoardRentSkin>> = { classic, forest };

/** Games started before the themes have none. */
export const skinOf = (theme: BoardRentThemeId | undefined) => SKINS[theme ?? 'classic'];

export const SkinContext = createContext(classic);
export const useSkin = () => useContext(SkinContext);
