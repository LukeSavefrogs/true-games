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
  if (!over && view.check) notices.push(t`Scacco!`);
  if (!over && wrong === view.moves) notices.push(t`Mossa non valida`);
  if (!over && view.last?.promo) notices.push(t`Pedone promosso!`);
  if (!over && view.last?.castle) notices.push(t`Arrocco`);
  if (over && view.end) {
    const end = {
      checkmate: t`Scacco matto!`,
      stalemate: t`Patta per stallo: nessuna mossa possibile senza essere sotto scacco`,
      repetition: t`Patta: stessa posizione ripetuta tre volte`,
      fifty: t`Patta: ${CHESS_QUIET_MOVES} mosse a testa senza catture né pedoni mossi`,
      material: t`Patta: pezzi insufficienti per dare scacco matto`,
      time: t`Tempo scaduto!`,
      timeDraw: t`Tempo scaduto, ma l'avversario non può dare scacco matto: patta`,
      agreement: t`Patta per accordo`,
      resign: t`${ph({ name: name(view.players[view.winners![0] === 0 ? 1 : 0]) })} abbandona`,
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
              label={t`Tempo di ${ph({ name: name(id) })}`}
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
            <span key={side} className="chess-taken" aria-label={t`Pezzi catturati`}>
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
          {status ?? (current === you ? t`Tocca a te` : t`Tocca a ${ph({ name: name(current!) })}`)}
          <PieceImg piece={pieceOf('k', view.turn)} className="chess-badge" />
        </p>
      )}
      <p className="chess-notice" aria-live="polite">
        {notices.join(' · ')}
      </p>
      {offerer !== null && !over && (
        <div className="chess-offer" role="status">
          <Handshake size={18} aria-hidden />
          <span>{t`${ph({ name: name(view.players[offerer]) })} propone la patta`}</span>
          {canAnswer && (
            <>
              <Button className="btn small primary" onClick={() => onDraw!('accept', responder!)}>
                {t`Accetta`}
              </Button>
              <Button className="btn small" onClick={() => onDraw!('decline', responder!)}>
                {t`Rifiuta`}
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
      {(canOffer && canPlay) || resignSide !== null ? (
        <div className="row chess-actions">
          {canOffer && canPlay && (
            <Button className="btn small" onClick={() => onDraw!('offer', view.turn)}>
              <Handshake size={16} aria-hidden /> {t`Proponi la patta`}
            </Button>
          )}
          {resignSide !== null && (
            <Button className="btn small" onClick={() => setResigning(resignSide)}>
              <Flag size={16} aria-hidden /> {t`Abbandona`}
            </Button>
          )}
        </div>
      ) : null}
      {view.log.length > 0 && (
        <details className="chess-log">
          <summary>{t`Mosse giocate (${ph({ n: view.log.length })})`}</summary>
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
        message={
          resigning === null
            ? ''
            : t`Abbandonando, la vittoria va a ${ph({ name: name(view.players[1 - resigning]) })}.`
        }
        hint={null}
        leaveLabel={t`Abbandona`}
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
