import { ph, t } from '@lingui/core/macro';
import {
  BOARD_RENT_HOTEL,
  BOARD_RENT_SALARY,
  BOARD_RENT_SQUARES,
  boardRentJailed,
  boardRentLook,
  boardRentProperty,
  type BoardRentLook,
  type BoardRentTableState,
} from '@veroplay/shared';
import { createContext, useContext, type CSSProperties, type ReactNode } from 'react';
import { squareCell, squareCenter, squareSide } from './geometry';
import { Button } from '../../components/ui/Button';
import { useSkin, type BoardRentSkin } from './skins';

/** Names of the colours (`--br-p0`…), in the same order. */
export const colorName = (color: number) =>
  [t`Green`, t`Fuchsia`, t`Blue`, t`Ochre`, t`Purple`, t`Red`, t`Teal`, t`Orange`, t`Slate`, t`Brown`][color];

/** Pawn and colour of each player of the game on screen. */
export const LooksContext = createContext<readonly BoardRentLook[] | undefined>(undefined);

/** Colour class of a player, as chosen. */
export const colorClass = (view: BoardRentTableState, player: number) => `p${boardRentLook(view, player).color}`;

/** A player's pawn, as a figure of their colour on a base: a different drawing each, so it doesn't rely on the colour alone. */
export function Pawn({ player, look, className = '' }: { player: number; look?: BoardRentLook; className?: string }) {
  const looks = useContext(LooksContext);
  const { pawn, color } = look ?? looks?.[player] ?? { pawn: player, color: player };
  const { icon: Icon, fill } = useSkin().pawns[pawn];
  return (
    <span className={`br-pawn p${color} ${className}`} aria-hidden>
      <svg viewBox="0 0 40 40">
        <ellipse className="side" cx="20" cy="34" rx="17" ry="5.5" />
        <ellipse className="top" cx="20" cy="31.5" rx="17" ry="5.5" />
        {['edge', 'body', 'lines'].map((layer) => (
          <g key={layer} className={layer} transform="translate(5 -.5) scale(1.25)">
            {fill && layer !== 'lines' && <path d={fill} />}
            <Icon />
          </g>
        ))}
      </svg>
    </span>
  );
}

/** Houses (or the hotel) on a street. */
export function Buildings({ level }: { level: number }) {
  const { house: House, hotel: Hotel } = useSkin();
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

/** The mark of a property: the colour of its group, or the icon it has on the board if it isn't a street. */
export function PropertyMark({ at, className }: { at: number; className: string }) {
  const { square } = useSkin();
  const sq = boardRentProperty(at);
  const Icon = sq.kind === 'street' ? null : square(at);
  return (
    <span className={`${className} ${sq.kind === 'street' ? `g-${sq.group}` : `k-${sq.kind}`}`} aria-hidden>
      {Icon && <Icon />}
    </span>
  );
}

/** Turns for the light of the scene to go from the start of the day (0) to its end (1). */
const DAY_TURNS = 80;

/** What a square says to who can't see it. */
function squareLabel(
  { squareName, words }: BoardRentSkin,
  view: BoardRentTableState,
  at: number,
  name: (player: number) => string,
): string {
  const parts = [squareName(at)];
  const owner = view.owner[at];
  if (owner !== null) parts.push(t`owner: ${ph({ name: name(owner) })}`);
  if (view.mortgaged[at]) parts.push(t`mortgaged`);
  if (boardRentJailed(view, at)) parts.push(words.ownerInJail());
  if (view.level[at] === BOARD_RENT_HOTEL) parts.push(words.hotel());
  else if (view.level[at]) parts.push(words.houses(view.level[at]));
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
  const skin = useSkin();
  const { squareName, price } = skin;
  const Jail = skin.jail;
  return (
    <div className="br-board">
      {BOARD_RENT_SQUARES.map((sq, at) => {
        const { col, row } = squareCell(at);
        const Icon = sq.kind === 'card' ? skin.decks[sq.deck] : skin.square(at);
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
              {sq.kind === 'jail' &&
                !Icon &&
                (Jail ? <Jail className="br-icon" aria-hidden /> : <span className="br-bars" aria-hidden />)}
              <span className="br-name">{squareName(at)}</span>
              {Icon && <Icon className="br-icon" aria-hidden />}
              {'price' in sq && <span className="br-price">{price(sq.price)}</span>}
              {sq.kind === 'tax' && <span className="br-price">{price(sq.amount)}</span>}
              {sq.kind === 'start' && <span className="br-price">+{price(BOARD_RENT_SALARY)}</span>}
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
          <Button key={at} {...props} onClick={() => onOpen(at)} aria-label={squareLabel(skin, view, at, name)}>
            {content}
          </Button>
        ) : (
          <div key={at} {...props}>
            {content}
          </div>
        );
      })}
      <div className="br-middle" style={{ '--day': Math.min((view.turns ?? 0) / DAY_TURNS, 1) } as CSSProperties}>
        {skin.scene}
        {children}
      </div>
      {view.players.map((id, i) => {
        if (!view.alive[i]) return null;
        const { x, y } = squareCenter(pos[i]);
        // Pawns on the same square sit side by side, in rows of two.
        const here = view.players.flatMap((_, j) => (view.alive[j] && pos[j] === pos[i] ? [j] : []));
        const k = here.indexOf(i);
        const dx = here.length > 1 ? (k % 2 ? 1.9 : -1.9) : 0;
        const dy = (Math.floor(k / 2) - (Math.ceil(here.length / 2) - 1) / 2) * 3.6;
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
