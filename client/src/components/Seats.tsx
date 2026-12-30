import { t } from '@lingui/core/macro';
import type { PlayerId, RoomView } from '@veroplay/shared';
import { ArrowRight, Crown, LogOut, Minus, WifiOff } from 'lucide-react';
import {
  createContext,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import type { ShownReactions } from '../net/useReactions';
import { Avatar } from './Avatar';
import { ReactionBubble } from './Reactions';
import { turnRing, type RingLink } from './turnRing';
import { Button } from './ui/Button';
import './seats.css';

/** A player of the game, as every game shows them. */
export interface PlayerSeat {
  id: PlayerId;
  /** Their color in the game. */
  color: string;
  /** It's their turn. */
  active?: boolean;
  /** The one figure to know: points, cards, time… Short: it sits under an avatar too. */
  value?: ReactNode;
  /** What `value` counts. */
  valueLabel?: string;
  /** Their mark in the game (X, a pawn, a disc…). */
  icon?: ReactNode;
  /** A word more, where there is room for it. */
  tag?: ReactNode;
  /** `tag` is only a figure: it fits on an avatar too. */
  shortTag?: boolean;
  /** From 0 to 1, drawn as a thin bar. */
  progress?: number;
  /** `value` deserves attention (e.g. one card left). */
  alert?: boolean;
  /** Out of the game. */
  out?: boolean;
  won?: boolean;
  /** Where cards fly from and to (see CardMotion). */
  spot?: string;
  className?: string;
}

/**
 * Shape of the bar of a room, by the space there is (the same limits as gameBar.css):
 * a row at the top, a thin column with the avatars, a wide one with the names.
 */
export type BarShape = 'row' | 'thin' | 'wide';
const WIDE = '(min-width: 1100px)';
const THIN = '(min-width: 560px) and (orientation: landscape)';
const shapeNow = (): BarShape => (matchMedia(WIDE).matches ? 'wide' : matchMedia(THIN).matches ? 'thin' : 'row');
function onShape(changed: () => void) {
  const queries = [matchMedia(WIDE), matchMedia(THIN)];
  for (const q of queries) q.addEventListener('change', changed);
  return () => {
    for (const q of queries) q.removeEventListener('change', changed);
  };
}

/** More players than this don't fit in the bar with their figures. */
const MAX_THIN = 6;
/** The same in the row at the top (on phones, from three players without names): the others go in a grid below it. */
const MAX_ROW = 4;
/** The most in that row for games that keep the grid (see `keepGrid`). */
const MAX_ROW_GRID = 2;

interface Bar {
  /** The room online, null on one device. */
  room: RoomView | null;
  reactions: ShownReactions;
  shape: BarShape;
  /** The list of the players is open. */
  open: boolean;
  setOpen: (open: boolean) => void;
  /** How many players the game on screen lists: null if it doesn't. */
  count: number | null;
  setCount: (count: number | null) => void;
  /** The game on screen keeps the grid (see `keepGrid`). */
  keepGrid: boolean;
  setKeepGrid: (keepGrid: boolean) => void;
  /** Where the seats go: always in sight, and inside the list. */
  chips: HTMLElement | null;
  setChips: (el: HTMLElement | null) => void;
  list: HTMLElement | null;
  setList: (el: HTMLElement | null) => void;
}
const NO_REACTIONS: ShownReactions = {};
const BarContext = createContext<Bar | null>(null);

/** Around a game with its bar, online or on one device: the players of the game go in the bar. */
export function SeatsProvider({
  room = null,
  reactions = NO_REACTIONS,
  children,
}: {
  room?: RoomView | null;
  reactions?: ShownReactions;
  children: ReactNode;
}) {
  const shape = useSyncExternalStore(onShape, shapeNow);
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState<number | null>(null);
  const [keepGrid, setKeepGrid] = useState(false);
  const [chips, setChips] = useState<HTMLElement | null>(null);
  const [list, setList] = useState<HTMLElement | null>(null);
  const bar = useMemo(
    () => ({
      room,
      reactions,
      shape,
      open,
      setOpen,
      count,
      setCount,
      keepGrid,
      setKeepGrid,
      chips,
      setChips,
      list,
      setList,
    }),
    [room, reactions, shape, open, count, keepGrid, chips, list],
  );
  return <BarContext value={bar}>{children}</BarContext>;
}

/** The bar around the game, for the bar itself. */
export function useSeatsBar() {
  return useContext(BarContext)!;
}

/** Who leads the room around the game, if any. */
export const useHostId = () => useContext(BarContext)?.room?.hostId;

/** Whether the closed bar has room for the players of the game (when wide, its list is always open instead). */
export function seatsClosed(count: number, shape: BarShape, keepGrid: boolean) {
  return shape === 'thin' ? count <= MAX_THIN : shape === 'row' && count <= (keepGrid ? MAX_ROW_GRID : MAX_ROW);
}

/** Who plays after whom, where it matters to know: shown from three players. */
export interface SeatOrder {
  /** Whose turn it is. */
  turn: number;
  /** -1 when the turns go backwards. */
  direction?: 1 | -1;
  /** The game has ended: the players keep their places, without arrows. */
  over?: boolean;
}

interface Props {
  seats: PlayerSeat[];
  name: (id: PlayerId) => string;
  /** The player using this device: gets "(tu)" after the name. */
  you?: PlayerId | null;
  /** The table shows its players already: nothing more on it, only in the bar. */
  onTable?: boolean;
  /** The players are tapped or aimed at to play: from three, on a phone, they stay in the grid. */
  keepGrid?: boolean;
  /** Puts the players in a ring with the arrows of the turns (it keeps the grid too), and marks who is next. */
  order?: SeatOrder;
  /** Tapping a player opens something about them. */
  onSelect?: (seat: number) => void;
  /** About the match, to read once: below the players in their list. */
  info?: ReactNode;
}

/**
 * The players of a game with their figures, once on the screen: in the bar of the
 * game, or here where the bar has no room for them (or there is no bar: spectator
 * screens).
 */
export function Seats({ seats, name, you, onTable = false, keepGrid: aimed = false, order, onSelect, info }: Props) {
  const bar = useContext(BarContext);
  const setCount = bar?.setCount;
  const setKeepGrid = bar?.setKeepGrid;
  const count = seats.length;
  const ordered = !!order && count > 2;
  const keepGrid = aimed || ordered;
  const ring = ordered
    ? turnRing(
        seats.map((s) => !s.out),
        order.turn,
        order.direction ?? 1,
      )
    : null;
  const over = !!order?.over;
  useLayoutEffect(() => {
    if (!setCount || !setKeepGrid) return;
    setCount(count);
    setKeepGrid(keepGrid);
    return () => {
      setCount(null);
      setKeepGrid(false);
    };
  }, [setCount, setKeepGrid, count, keepGrid]);
  const closed = !!bar && seatsClosed(count, bar.shape, keepGrid);

  const draw = (look: 'cell' | 'chip' | 'row') =>
    seats.map((s, i) => (
      <SeatView
        key={s.id}
        seat={s}
        index={i}
        look={look}
        name={name(s.id)}
        you={s.id === you}
        bar={bar}
        next={!over && ring?.next === i}
        area={look === 'cell' ? ring?.areas[i] : undefined}
        direction={order?.direction ?? 1}
        // In the list each arrow leads to the row below: there is none after the last one.
        link={
          look === 'row' && !over && ring && i < count - 1
            ? { ...ring.links[i], angle: order?.direction === -1 ? 270 : 90 }
            : undefined
        }
        // In the closed bar a tap opens the list.
        onSelect={
          onSelect && (look === 'cell' || look === 'row')
            ? (seat) => {
                bar?.setOpen(false);
                onSelect(seat);
              }
            : undefined
        }
      />
    ));
  const grid = !closed && bar?.shape !== 'wide' && !onTable && (
    <div
      className={`seats ${ring ? 'ring' : ''}`}
      style={ring ? ({ '--columns': ring.columns - 1 } as CSSProperties) : undefined}
      data-count={count}
      role="group"
      aria-label={t`Players`}
    >
      {draw('cell')}
      {!over && ring?.links.map((l, i) => <SeatLink key={i} link={l} direction={order?.direction ?? 1} />)}
    </div>
  );
  const about = info && <p className="seats-info">{info}</p>;
  if (!bar)
    return (
      <>
        {grid}
        {about}
      </>
    );
  return (
    <>
      {grid}
      {closed && bar.chips && createPortal(draw('chip'), bar.chips)}
      {(bar.shape === 'wide' || bar.open) &&
        bar.list &&
        createPortal(
          <>
            {draw('row')}
            {about}
          </>,
          bar.list,
        )}
    </>
  );
}

function SeatView({
  seat,
  index,
  look,
  name,
  you,
  bar,
  next: following,
  area,
  link,
  direction,
  onSelect,
}: {
  seat: PlayerSeat;
  index: number;
  look: 'cell' | 'chip' | 'row';
  name: string;
  you: boolean;
  bar: Bar | null;
  /** They play after the player of this turn. */
  next: boolean;
  /** Their place in the grid. */
  area?: string;
  /** The arrow to the player below. */
  link?: RingLink;
  direction: 1 | -1;
  onSelect?: (seat: number) => void;
}) {
  // Whoever has to answer a card during someone else's turn is playing now, not next.
  const next = following && !seat.active;
  const player = bar?.room?.players.find((p) => p.id === seat.id);
  const gone = !!bar?.room?.gone.some((p) => p.id === seat.id);
  const offline = gone || (!!player && !player.connected);
  const reaction = look === 'row' ? bar?.reactions[seat.id] : undefined;
  const className = [
    'seat',
    look,
    seat.active && 'active',
    next && 'next',
    seat.alert && 'alert',
    seat.out && 'out',
    seat.won && 'won',
    seat.shortTag && 'short-tag',
    offline && 'offline',
    seat.className,
  ]
    .filter(Boolean)
    .join(' ');
  const content = (
    <>
      <SeatMark id={seat.id} name={name} icon={seat.icon} />
      <span className="seat-name">
        {name}
        {you && name !== t`You` && <small> {t`(you)`}</small>}
      </span>
      {look === 'row' && seat.id === bar?.room?.hostId && <Crown size={14} className="crown" aria-label={t`Host`} />}
      {gone ? (
        <LogOut size={14} aria-label={t`Left the room`} />
      ) : (
        offline && <WifiOff size={14} aria-label={t`Disconnected`} />
      )}
      {seat.tag && <span className="seat-tag">{seat.tag}</span>}
      {next && <span className="seat-next">{t({ message: 'Next', context: 'player' })}</span>}
      {seat.value !== undefined && seat.value !== null && (
        <b className="seat-value" title={seat.valueLabel}>
          {seat.value}
        </b>
      )}
      {seat.progress !== undefined && (
        <span className="seat-progress" aria-hidden>
          <span style={{ width: `${Math.min(100, seat.progress * 100)}%` }} />
        </span>
      )}
      {reaction && <ReactionBubble key={reaction.key} reaction={reaction.reaction} />}
      {link && <SeatLink link={link} direction={direction} />}
    </>
  );
  const props = {
    className,
    style: { '--seat': seat.color, gridArea: area } as CSSProperties,
    'data-seat': index,
    'aria-current': seat.active || undefined,
    'data-spot': seat.spot,
  };
  return onSelect ? (
    <Button {...props} onClick={() => onSelect(index)}>
      {content}
    </Button>
  ) : (
    // React sends the taps on a portal to its parent here, not to the button of the bar around it.
    <span {...props} onClick={look === 'chip' ? () => bar?.setOpen(!bar.open) : undefined}>
      {content}
    </span>
  );
}

/** The arrow from a player to the next one. */
function SeatLink({ link, direction }: { link: RingLink; direction: 1 | -1 }) {
  const Icon = link.through ? Minus : ArrowRight;
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef({ direction, angle: link.angle });
  // When the turns go the other way, the arrows turn around and light up.
  useLayoutEffect(() => {
    const before = shown.current;
    shown.current = { direction, angle: link.angle };
    if (before.direction === direction || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    ref.current?.animate([{ color: 'var(--accent)' }, { color: 'var(--accent)', offset: 0.7 }, {}], 1000);
    ref.current?.querySelector('svg')?.animate(
      [
        { rotate: `${before.angle}deg`, scale: 1 },
        { scale: 1.5, offset: 0.5 },
        { rotate: `${link.angle}deg`, scale: 1 },
      ],
      { duration: 600, easing: 'ease-in-out' },
    );
  }, [direction, link.angle]);
  const className = ['seat-link', link.angle % 180 !== 0 && 'vertical', link.now && 'now'].filter(Boolean).join(' ');
  return (
    <span ref={ref} className={className} style={{ gridArea: link.area }} aria-hidden>
      <Icon size={16} style={{ rotate: `${link.angle}deg` }} />
    </span>
  );
}

/** The face of a player, the same in every game: their color, with their mark in the corner. */
export function SeatMark({
  id,
  name,
  icon,
  size = 24,
}: {
  id: PlayerId;
  name: string;
  icon?: ReactNode;
  size?: number;
}) {
  const player = useContext(BarContext)?.room?.players.find((p) => p.id === id);
  return (
    <span className="seat-mark" aria-hidden>
      <Avatar id={player?.avatar} name={name} size={size} frame={player?.frame} />
      {icon && <span className="seat-badge">{icon}</span>}
    </span>
  );
}

/** Who a place on the table belongs to (a hand, a pile): the same face as in the list of the players. */
export function SeatLabel({ id, name, color }: { id: PlayerId; name: string; color: string }) {
  return (
    <span className="seat-label" style={{ '--seat': color } as CSSProperties}>
      <SeatMark id={id} name={name} size={18} />
      <span className="seat-name">{name}</span>
    </span>
  );
}
