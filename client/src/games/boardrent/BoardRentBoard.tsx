import { ph, t } from '@lingui/core/macro';
import {
  BOARD_RENT_HOTEL,
  BOARD_RENT_SQUARES,
  boardRentJailed,
  boardRentLook,
  type BoardRentLook,
  type BoardRentSquare,
  type BoardRentTableState,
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
  type LucideIcon,
} from 'lucide-react';
import { createContext, useContext, type CSSProperties, type ReactNode } from 'react';
import { tr } from '../../i18n';
import { squareCell, squareCenter, squareSide } from './geometry';
import { Button } from '../../components/ui/Button';

/** Every player has a colour and an animal (or a vehicle), so pawns don't rely on the colour alone. */
export const PAWNS: readonly LucideIcon[] = [Cat, Car, Dog, Bird, Sailboat, Rabbit, Turtle, Rocket, Squirrel, Plane];

/** Names of the pawns, for who can't see them. */
export const pawnName = (pawn: number) =>
  [t`Gatto`, t`Auto`, t`Cane`, t`Uccello`, t`Barca`, t`Coniglio`, t`Tartaruga`, t`Razzo`, t`Scoiattolo`, t`Aereo`][
    pawn
  ];

/** Names of the colours (`--br-p0`…), in the same order. */
export const colorName = (color: number) =>
  [t`Verde`, t`Fucsia`, t`Blu`, t`Ocra`, t`Viola`, t`Rosso`, t`Turchese`, t`Arancione`, t`Ardesia`, t`Marrone`][color];

/** Pawn and colour of each player of the game on screen. */
export const LooksContext = createContext<readonly BoardRentLook[] | undefined>(undefined);

/** Colour class of a player, as chosen. */
export const colorClass = (view: BoardRentTableState, player: number) => `p${boardRentLook(view, player).color}`;

/** Amounts are written the same way everywhere, as on the cards. */
export const money = (amount: number) => `$${amount}`;

export const squareName = (at: number) => tr(BOARD_RENT_SQUARES[at].name);

/** A player's pawn, as a disc of their colour. */
export function Pawn({ player, look, className = '' }: { player: number; look?: BoardRentLook; className?: string }) {
  const looks = useContext(LooksContext);
  const { pawn, color } = look ?? looks?.[player] ?? { pawn: player, color: player };
  const Icon = PAWNS[pawn];
  return (
    <span className={`br-pawn p${color} ${className}`} aria-hidden>
      <Icon />
    </span>
  );
}

/** Houses (or the hotel) on a street. */
export function Buildings({ level }: { level: number }) {
  if (level === 0) return null;
  if (level === BOARD_RENT_HOTEL)
    return (
      <span className="br-buildings hotel" aria-hidden>
        <Hotel />
      </span>
    );
  return (
    <span className="br-buildings" aria-hidden>
      {Array.from({ length: level }, (_, i) => (
        <House key={i} />
      ))}
    </span>
  );
}

function squareIcon(sq: BoardRentSquare, at: number): LucideIcon | null {
  switch (sq.kind) {
    case 'street':
    case 'jail':
      return null;
    case 'start':
      return Flag;
    case 'station':
      return TrainFront;
    case 'utility':
      return at === 12 ? Lightbulb : Droplets;
    case 'tax':
      return at === 4 ? Landmark : Gem;
    case 'card':
      return sq.deck === 'chance' ? CircleQuestionMark : Gift;
    case 'parking':
      return CircleParking;
    case 'goToJail':
      return Siren;
  }
}

/** What a square says to who can't see it. */
function squareLabel(view: BoardRentTableState, at: number, name: (player: number) => string): string {
  const parts = [squareName(at)];
  const owner = view.owner[at];
  if (owner !== null) parts.push(t`proprietario: ${ph({ name: name(owner) })}`);
  if (view.mortgaged[at]) parts.push(t`ipotecata`);
  if (boardRentJailed(view, at)) parts.push(t`proprietario in prigione: niente affitto`);
  if (view.level[at] === BOARD_RENT_HOTEL) parts.push(t`albergo`);
  else if (view.level[at]) parts.push(t`case: ${ph({ n: view.level[at] })}`);
  return parts.join(', ');
}

interface Props {
  view: BoardRentTableState;
  /** Square where each pawn is shown. */
  pos: number[];
  name: (player: number) => string;
  /** Square to point out (e.g. the one for sale). */
  focus: number | null;
  /** Squares where somebody has just built. */
  built: number[];
  onOpen: (at: number) => void;
  /** In the middle of the board. */
  children: ReactNode;
}

/** The board: tap a property to see its contract. */
export function BoardRentBoard({ view, pos, name, focus, built, onOpen, children }: Props) {
  return (
    <div className="br-board">
      {BOARD_RENT_SQUARES.map((sq, at) => {
        const { col, row } = squareCell(at);
        const Icon = squareIcon(sq, at);
        const owner = view.owner[at];
        const classes = [
          'br-square',
          squareSide(at),
          `k-${sq.kind}`,
          at % 10 === 0 && 'corner',
          sq.kind === 'card' && sq.deck,
          view.mortgaged[at] && 'mortgaged',
          boardRentJailed(view, at) && 'locked',
          focus === at && 'focus',
          built.includes(at) && 'built',
        ];
        const content = (
          <>
            {sq.kind === 'street' && (
              <span className={`br-strip g-${sq.group}`}>
                <Buildings level={view.level[at]} />
              </span>
            )}
            <span className="br-face">
              {sq.kind === 'jail' && <span className="br-bars" aria-hidden />}
              <span className="br-name">{tr(sq.name)}</span>
              {Icon && <Icon className="br-icon" aria-hidden />}
              {'price' in sq && <span className="br-price">{money(sq.price)}</span>}
              {sq.kind === 'tax' && <span className="br-price">{money(sq.amount)}</span>}
              {sq.kind === 'start' && <span className="br-price">+$200</span>}
            </span>
            {owner !== null && <span className={`br-owner ${colorClass(view, owner)}`} />}
          </>
        );
        const props = {
          className: classes.filter(Boolean).join(' '),
          style: { gridColumn: col, gridRow: row } as CSSProperties,
          title: squareName(at),
        };
        return 'price' in sq ? (
          <Button key={at} {...props} onClick={() => onOpen(at)} aria-label={squareLabel(view, at, name)}>
            {content}
          </Button>
        ) : (
          <div key={at} {...props}>
            {content}
          </div>
        );
      })}
      <div className="br-middle">{children}</div>
      {view.players.map((id, i) => {
        if (!view.alive[i]) return null;
        const { x, y } = squareCenter(pos[i]);
        // Pawns on the same square sit side by side, in rows of two.
        const here = view.players.flatMap((_, j) => (view.alive[j] && pos[j] === pos[i] ? [j] : []));
        const k = here.indexOf(i);
        const dx = here.length > 1 ? (k % 2 ? 1.7 : -1.7) : 0;
        const dy = (Math.floor(k / 2) - (Math.ceil(here.length / 2) - 1) / 2) * 3.2;
        return (
          <span
            key={id}
            className={`br-pawn-at ${i === view.turn ? 'active' : ''}`}
            style={{ left: `${x + dx}%`, top: `${y + dy}%` }}
            title={name(i)}
          >
            <Pawn player={i} />
          </span>
        );
      })}
    </div>
  );
}
