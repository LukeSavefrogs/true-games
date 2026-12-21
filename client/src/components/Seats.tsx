import { t } from '@lingui/core/macro';
import type { PlayerId, RoomView } from '@veroplay/shared';
import { Crown, LogOut, WifiOff } from 'lucide-react';
import {
  createContext,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import type { ShownReactions } from '../net/useReactions';
import { Avatar } from './Avatar';
import { PlayerTitle } from './PlayerTitle';
import { ReactionBubble } from './Reactions';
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
/** In the row at the top, the names of two players fit; the others go in a grid below it. */
const MAX_ROW = 2;

interface Game {
  count: number;
  onTable: boolean;
}
interface Bar {
  room: RoomView;
  me: PlayerId;
  reactions: ShownReactions;
  shape: BarShape;
  /** The list of the players is open. */
  open: boolean;
  setOpen: (open: boolean) => void;
  /** What the game on screen shows, if it lists its players. */
  game: Game | null;
  setGame: (game: Game | null) => void;
  /** Where the seats go: always in sight, and inside the list. */
  chips: HTMLElement | null;
  setChips: (el: HTMLElement | null) => void;
  list: HTMLElement | null;
  setList: (el: HTMLElement | null) => void;
}
const BarContext = createContext<Bar | null>(null);

/** Around a room with its game: the players of the game go in the bar. */
export function SeatsProvider({
  room,
  me,
  reactions,
  children,
}: {
  room: RoomView;
  me: PlayerId;
  reactions: ShownReactions;
  children: ReactNode;
}) {
  const shape = useSyncExternalStore(onShape, shapeNow);
  const [open, setOpen] = useState(false);
  const [game, setGame] = useState<Game | null>(null);
  const [chips, setChips] = useState<HTMLElement | null>(null);
  const [list, setList] = useState<HTMLElement | null>(null);
  const bar = useMemo(
    () => ({ room, me, reactions, shape, open, setOpen, game, setGame, chips, setChips, list, setList }),
    [room, me, reactions, shape, open, game, chips, list],
  );
  return <BarContext value={bar}>{children}</BarContext>;
}

/** The bar around the game, for the bar itself. */
export function useSeatsBar() {
  return useContext(BarContext)!;
}

/** What the closed bar shows of the players: with their figures, only who they are, or nothing. */
export function closedSeats({ game, shape }: Pick<Bar, 'game' | 'shape'>): 'full' | 'plain' | 'none' {
  if (!game || shape === 'wide' || game.count > MAX_THIN) return 'none';
  if (shape === 'thin' || game.count <= MAX_ROW) return 'full';
  return game.onTable ? 'plain' : 'none';
}

/** Whether the figures of `count` players are in the bar of the room: if not, the table shows them. */
export function useSeatsInBar(count: number) {
  const bar = useContext(BarContext);
  return !!bar && (bar.shape === 'wide' || (bar.shape === 'thin' ? count <= MAX_THIN : count <= MAX_ROW));
}

interface Props {
  seats: PlayerSeat[];
  name: (id: PlayerId) => string;
  /** The player using this device: gets "(tu)" after the name. */
  you?: PlayerId | null;
  /** The table shows its players already: nothing more on it, only in the bar. */
  onTable?: boolean;
  /** Tapping a player opens something about them. */
  onSelect?: (seat: number) => void;
}

/**
 * The players of a game with their figures, once on the screen: in the bar of the
 * room, or here where the bar has no room for them (or there is no bar: games on
 * one device and spectator screens).
 */
export function Seats({ seats, name, you, onTable = false, onSelect }: Props) {
  const bar = useContext(BarContext);
  const setGame = bar?.setGame;
  const count = seats.length;
  useLayoutEffect(() => {
    if (!setGame) return;
    setGame({ count, onTable });
    return () => setGame(null);
  }, [setGame, count, onTable]);
  const inBar = useSeatsInBar(count);

  const draw = (look: 'cell' | 'chip' | 'plain' | 'row') =>
    seats.map((s, i) => (
      <SeatView
        key={s.id}
        seat={s}
        index={i}
        look={look}
        name={name(s.id)}
        you={s.id === you}
        bar={bar}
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
  const grid = !inBar && !onTable && (
    <div className="seats" data-count={count} role="group" aria-label={t`Giocatori`}>
      {draw('cell')}
    </div>
  );
  if (!bar) return grid;
  const closed = closedSeats({ game: { count, onTable }, shape: bar.shape });
  return (
    <>
      {grid}
      {closed !== 'none' && bar.chips && createPortal(draw(closed === 'full' ? 'chip' : 'plain'), bar.chips)}
      {(bar.shape === 'wide' || bar.open) && bar.list && createPortal(draw('row'), bar.list)}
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
  onSelect,
}: {
  seat: PlayerSeat;
  index: number;
  look: 'cell' | 'chip' | 'plain' | 'row';
  name: string;
  you: boolean;
  bar: Bar | null;
  onSelect?: (seat: number) => void;
}) {
  const player = bar?.room.players.find((p) => p.id === seat.id);
  const gone = !!bar?.room.gone.some((p) => p.id === seat.id);
  const offline = gone || (!!player && !player.connected);
  const reaction = look === 'row' ? bar?.reactions[seat.id] : undefined;
  const className = [
    'seat',
    look,
    seat.active && 'active',
    seat.alert && 'alert',
    seat.out && 'out',
    seat.won && 'won',
    offline && 'offline',
    seat.className,
  ]
    .filter(Boolean)
    .join(' ');
  // The mark of the game says more than an initial; with the names there is room for both.
  const face = bar && (look === 'row' || look === 'plain' || !seat.icon);
  const content = (
    <>
      <span className="seat-mark" aria-hidden>
        {face ? <Avatar id={player?.avatar} name={name} size={24} frame={player?.frame} /> : (seat.icon ?? <i />)}
      </span>
      <span className="seat-name">
        {name}
        {you && name !== t`Tu` && <small> {t`(tu)`}</small>}
      </span>
      {look === 'row' && (
        <>
          <PlayerTitle id={player?.title} />
          {seat.id === bar?.room.hostId && <Crown size={14} className="crown" aria-label={t`Host`} />}
          {seat.icon}
        </>
      )}
      {gone ? (
        <LogOut size={14} aria-label={t`Ha lasciato la stanza`} />
      ) : (
        offline && <WifiOff size={14} aria-label={t`Scollegato`} />
      )}
      {look !== 'plain' && seat.tag && <span className="seat-tag">{seat.tag}</span>}
      {look !== 'plain' && seat.value !== undefined && seat.value !== null && (
        <b className="seat-value" title={seat.valueLabel}>
          {seat.value}
        </b>
      )}
      {look !== 'plain' && seat.progress !== undefined && (
        <span className="seat-progress" aria-hidden>
          <span style={{ width: `${Math.min(100, seat.progress * 100)}%` }} />
        </span>
      )}
      {reaction && <ReactionBubble key={reaction.key} reaction={reaction.reaction} />}
    </>
  );
  const props = {
    className,
    style: { '--seat': seat.color } as CSSProperties,
    'data-seat': index,
    'data-spot': seat.spot,
  };
  return onSelect ? (
    <button type="button" {...props} onClick={() => onSelect(index)}>
      {content}
    </button>
  ) : (
    // React sends the taps on a portal to its parent here, not to the button of the bar around it.
    <span {...props} onClick={look === 'chip' || look === 'plain' ? () => bar?.setOpen(!bar.open) : undefined}>
      {content}
    </span>
  );
}
