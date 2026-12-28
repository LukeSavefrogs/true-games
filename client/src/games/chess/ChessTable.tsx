import { ph, t } from '@lingui/core/macro';
import {
  chessMoves,
  chessSide,
  chessType,
  chessStartBoard,
  CHESS_POINTS,
  CHESS_QUIET_MOVES,
  type ChessPiece,
  type ChessPieceType,
  type ChessSide,
  type ChessView,
  type PlayerId,
} from '@veroplay/shared';
import { Flag, Handshake } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { Seats } from '../../components/Seats';
import { LeaveGameDialog } from '../../components/LeaveGameDialog';
import { TimerChip, useCountdown } from '../../components/TimerChip';
import { SLOW_IDLE, TurnBanner } from '../../components/TurnBanner';
import { ChessBoard, type ChessChoice } from './ChessBoard';
import { pieceOf, PieceImg, sideColor } from './pieces';
import { Button } from '../../components/ui/Button';
import './chess.css';

export type DrawAnswer = 'offer' | 'accept' | 'decline';

interface Props {
  view: ChessView;
  name: (id: PlayerId) => string;
  /**
   * The player using this device: null for spectators, undefined when two
   * people share the device (every turn is announced).
   */
  you?: PlayerId | null;
  /** Adds "(tu)" next to your name (online, where everyone has a real name). */
  tagYou?: boolean;
  canPlay: boolean;
  onPlay: (move: ChessChoice) => void;
  /** Draw offers and answers; without it there are no draw buttons. */
  onDraw?: (answer: DrawAnswer, side: ChessSide) => void;
  /** Resigning (after a confirmation); without it there is no button. */
  onResign?: (side: ChessSide) => void;
  /** The computer answers the offers by itself: no buttons for its side. */
  cpu?: PlayerId;
  /** Changes with every new state, to restart the countdowns. */
  tick: unknown;
  /** Extra line under the players (e.g. the score of local games). */
  extra?: ReactNode;
  /** Shown instead of whose turn it is (e.g. while the computer's engine loads). */
  status?: string;
}

const ORDER: ChessPieceType[] = ['q', 'r', 'b', 'n', 'p'];
const START = chessStartBoard();

/** Pieces of `side` no longer on the board (captured), strongest first. */
function lost(board: ChessView['board'], side: ChessSide): ChessPiece[] {
  const count = (b: ChessView['board'], type: ChessPieceType) =>
    b.filter((p) => p && chessSide(p) === side && chessType(p) === type).length;
  const missing = (type: ChessPieceType) => count(START, type) - count(board, type);
  // A promoted pawn left the board without being captured: it's the extra piece.
  const promoted = ORDER.slice(0, 4).reduce((n, type) => n + Math.max(0, -missing(type)), 0);
  const lostOf = (type: ChessPieceType) => Math.max(0, missing(type) - (type === 'p' ? promoted : 0));
  return ORDER.flatMap((type) => Array<ChessPiece>(lostOf(type)).fill(pieceOf(type, side)));
}

const material = (board: ChessView['board'], side: ChessSide) =>
  board.reduce((sum, p) => sum + (p && chessSide(p) === side ? CHESS_POINTS[chessType(p)] : 0), 0);

/** Players with their clocks and captures, the turn, the board, draw offers, resigning and the moves played. */
export function ChessTable({
  view,
  name,
  you,
  tagYou = false,
  canPlay,
  onPlay,
  onDraw,
  onResign,
  cpu,
  tick,
  extra,
  status,
}: Props) {
  const over = view.winners !== null;
  const current = over ? null : view.players[view.turn];
  const clockLeft = useCountdown(view.clockLeft && !over ? view.clockLeft[view.turn] : null, tick);
  const clock = (i: number) =>
    !view.clockLeft ? null : i === view.turn && !over ? clockLeft : Math.ceil(view.clockLeft[i] / 1000);
  const legal = useMemo(() => (canPlay && !over ? chessMoves(view) : []), [canPlay, over, view]);
  const [wrong, setWrong] = useState<number | null>(null);
  const [resigning, setResigning] = useState<ChessSide | null>(null);
  // Seen from the side of who plays on this device.
  const mySide = you ? view.players.indexOf(you) : -1;
  const flip = mySide === 1;
  const shared = you === undefined;

  const notices: string[] = [];
  if (!over && view.check) notices.push(t`Check!`);
  if (!over && wrong === view.moves) notices.push(t`Invalid move`);
  if (!over && view.last?.promo) notices.push(t`Pawn promoted!`);
  if (!over && view.last?.castle) notices.push(t`Castling`);
  if (over && view.end) {
    const end = {
      checkmate: t`Checkmate!`,
      stalemate: t`Stalemate: a draw, no legal move and not in check`,
      repetition: t`Draw: same position three times`,
      fifty: t`Draw: ${CHESS_QUIET_MOVES} moves each with no captures or pawn moves`,
      material: t`Draw: not enough pieces to checkmate`,
      time: t`Time's up!`,
      timeDraw: t`Time's up, but the opponent can't checkmate: draw`,
      agreement: t`Draw by agreement`,
      resign: t`${ph({ name: name(view.players[view.winners![0] === 0 ? 1 : 0]) })} resigns`,
    } as const;
    notices.push(end[view.end]);
  }

  // Draw offers: on your turn you can offer; the other side answers.
  const offerer = view.drawOffer;
  const responder = offerer === null ? null : ((1 - offerer) as ChessSide);
  const canOffer =
    !!onDraw &&
    !over &&
    offerer === null &&
    view.offeredAt[view.turn] !== view.moves &&
    view.players[view.turn] !== cpu &&
    (shared || mySide === view.turn);
  // Always in sight for who plays, but usable only when an offer is possible.
  const showOffer = !!onDraw && !over && (shared || mySide >= 0);
  const canAnswer =
    !!onDraw && !over && responder !== null && view.players[responder] !== cpu && (shared || mySide === responder);
  // On a shared device whoever is on turn can resign; online only your side.
  const resignSide: ChessSide | null =
    !onResign || over
      ? null
      : shared
        ? view.players[view.turn] === cpu
          ? null
          : view.turn
        : mySide >= 0
          ? (mySide as ChessSide)
          : null;

  const pairs: string[][] = [];
  view.log.forEach((san, i) => (i % 2 ? pairs[pairs.length - 1].push(san) : pairs.push([san])));

  return (
    <>
      <Seats
        seats={view.players.map((id, i) => ({
          id,
          color: sideColor(i),
          active: id === current,
          icon: <PieceImg piece={pieceOf('k', i)} className="chess-badge" label />,
          value: view.clockLeft ? (
            <TimerChip
              seconds={clock(i)}
              label={t`${ph({ name: name(id) })}'s time`}
              active={i === view.turn && !over}
            />
          ) : undefined,
        }))}
        name={name}
        you={tagYou ? you : null}
      />
      <div className="chess-captures">
        {([0, 1] as const).map((side) => {
          const other = (1 - side) as ChessSide;
          const taken = lost(view.board, other);
          const ahead = material(view.board, side) - material(view.board, other);
          return (
            <span key={side} className="chess-taken" aria-label={t`Captured pieces`}>
              {taken.length > 0 && <PieceImg piece={pieceOf('k', side)} className="chess-badge" />}
              {taken.map((p, k) => (
                <PieceImg key={k} piece={p} />
              ))}
              {ahead > 0 && <small>+{ahead}</small>}
            </span>
          );
        })}
      </div>
      {extra}
      {!over && (
        <p className="status with-icon">
          {status ?? (current === you ? t`Your turn` : t`${ph({ name: name(current!) })}'s turn`)}
          <PieceImg piece={pieceOf('k', view.turn)} className="chess-badge" />
        </p>
      )}
      <p className="chess-notice" aria-live="polite">
        {notices.join(' · ')}
      </p>
      {offerer !== null && !over && (
        <div className="chess-offer" role="status">
          <Handshake size={18} aria-hidden />
          <span>{t`${ph({ name: name(view.players[offerer]) })} offers a draw`}</span>
          {canAnswer && (
            <>
              <Button className="btn small primary" onClick={() => onDraw!('accept', responder!)}>
                {t`Accept`}
              </Button>
              <Button className="btn small" onClick={() => onDraw!('decline', responder!)}>
                {t`Decline`}
              </Button>
            </>
          )}
        </div>
      )}
      <ChessBoard
        state={view}
        legal={legal}
        onPlay={onPlay}
        hints={view.hints}
        flip={flip}
        halo={current ? sideColor(view.turn) : undefined}
        onIllegal={() => setWrong(view.moves)}
      />
      {showOffer || resignSide !== null ? (
        <div className="row chess-actions">
          {showOffer && (
            <Button className="btn small" disabled={!canOffer || !canPlay} onClick={() => onDraw!('offer', view.turn)}>
              <Handshake size={16} aria-hidden /> {t`Offer a draw`}
            </Button>
          )}
          {resignSide !== null && (
            <Button className="btn small" onClick={() => setResigning(resignSide)}>
              <Flag size={16} aria-hidden /> {t`Resign`}
            </Button>
          )}
        </div>
      ) : null}
      {view.log.length > 0 && (
        <details className="chess-log">
          <summary>{t`Moves played (${ph({ n: view.log.length })})`}</summary>
          <ol>
            {pairs.map((p, i) => (
              <li key={i}>
                {p[0]} {p[1] ?? ''}
              </li>
            ))}
          </ol>
        </details>
      )}
      <LeaveGameDialog
        open={resigning !== null && !over}
        onStay={() => setResigning(null)}
        onLeave={() => {
          if (resigning !== null) onResign!(resigning);
          setResigning(null);
        }}
        message={resigning === null ? '' : t`If you resign, ${ph({ name: name(view.players[1 - resigning]) })} wins.`}
        hint={null}
        leaveLabel={t`Resign`}
      />
      <TurnBanner
        idle={SLOW_IDLE}
        current={current}
        you={you}
        name={name}
        color={(id) => sideColor(view.players.indexOf(id))}
        icon={(id) => <PieceImg piece={pieceOf('k', view.players.indexOf(id))} className="chess-banner-piece" />}
      />
    </>
  );
}
