import { ph, t } from '@lingui/core/macro';
import { checkersMoves, type CheckersSide, type CheckersView, type PlayerId } from '@veroplay/shared';
import { Flag, Handshake } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { LeaveGameDialog } from '../../components/LeaveGameDialog';
import { Seats } from '../../components/Seats';
import { TimerChip, useCountdown } from '../../components/TimerChip';
import { SLOW_IDLE, TurnBanner } from '../../components/TurnBanner';
import { useReportBusy } from '../../components/useEndShown';
import { CheckersBoard, PieceIcon, sideColor, useCheckersReplay } from './CheckersBoard';
import { Button } from '../../components/ui/Button';
import './checkers.css';

export type DrawAnswer = 'offer' | 'accept' | 'decline';

interface Props {
  view: CheckersView;
  name: (id: PlayerId) => string;
  /**
   * The player using this device: null for spectators, undefined when two
   * people share the device (every turn is announced).
   */
  you?: PlayerId | null;
  /** Adds "(tu)" next to your name (online, where everyone has a real name). */
  tagYou?: boolean;
  canPlay: boolean;
  onPlay: (path: number[]) => void;
  /** Draw offers and answers; without it there are no draw buttons. */
  onDraw?: (answer: DrawAnswer, side: CheckersSide) => void;
  /** Resigning (after a confirmation); without it there is no button. */
  onResign?: (side: CheckersSide) => void;
  /** The computer answers the offers by itself: no buttons for its side. */
  cpu?: PlayerId;
  /** Changes with every new state, to restart the countdowns. */
  tick: unknown;
  /** Called with true while the last move is being replayed. */
  onBusy?: (busy: boolean) => void;
  /** Extra line under the players (e.g. the score of local games). */
  extra?: ReactNode;
}

/** Players with their clocks and pieces, the turn, the board, draw offers and the notices of the last move. */
export function CheckersTable({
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
  onBusy,
  extra,
}: Props) {
  const busy = useCheckersReplay(view);
  useReportBusy(busy, onBusy);
  const over = view.winners !== null;
  const [resigning, setResigning] = useState<CheckersSide | null>(null);
  const current = over ? null : view.players[view.turn];
  const turnLeft = useCountdown(view.turnLeft, tick);
  const clockLeft = useCountdown(view.clockLeft && !over ? view.clockLeft[view.turn] : null, tick);
  const clock = (i: number) =>
    !view.clockLeft ? null : i === view.turn && !over ? clockLeft : Math.ceil(view.clockLeft[i] / 1000);
  const legal = useMemo(
    () => (canPlay && !over ? checkersMoves(view.board, view.turn, view) : []),
    [canPlay, over, view],
  );
  // The captured pieces count until the capture has been replayed.
  const pieces = [...view.board, ...((busy && view.last?.taken) || [])];
  const counts = [0, 1].map(
    (side) => pieces.filter((p) => p && (side === 0 ? p === 'w' || p === 'W' : p === 'b' || p === 'B')).length,
  );
  // Seen from the side of who plays on this device.
  const mySide = you ? view.players.indexOf(you) : -1;
  const flip = mySide === 1;

  const notices: string[] = [];
  if (view.auto) notices.push(t`Time's up: random move`);
  if (!over && view.last?.captured.length) {
    const n = view.last.captured.length;
    notices.push(n === 1 ? t`Capture!` : t`Multiple capture: ${ph({ n })} pieces!`);
  }
  if (!over && view.last?.promoted) notices.push(t`Man crowned king!`);
  if (!over && legal.some((m) => m.captured.length) && view.capture === 'forced') notices.push(t`You must capture`);
  // Why the game ended, once the last move has been replayed.
  if (over && !busy) {
    const end = {
      pieces: t`No pieces left`,
      blocked: t`No moves left`,
      time: t`Time's up!`,
      agreement: t`Draw by agreement`,
      repetition: t`Draw: same position three times`,
      resign: t`${ph({ name: name(view.players[view.winners![0] === 0 ? 1 : 0]) })} resigns`,
      quiet: t`Draw: too many moves without captures or men moved`,
    } as const;
    if (view.end) notices.push(end[view.end]);
  }

  // Draw offers: on your turn you can offer; the other side answers.
  const offerer = view.drawOffer;
  const responder = offerer === null ? null : ((1 - offerer) as CheckersSide);
  const shared = you === undefined;
  const canOffer =
    !!onDraw &&
    !over &&
    offerer === null &&
    view.offeredAt[view.turn] !== view.moves &&
    view.players[view.turn] !== cpu &&
    (shared ? true : mySide === view.turn);
  const canAnswer =
    !!onDraw && !over && responder !== null && view.players[responder] !== cpu && (shared || mySide === responder);

  // On a shared device whoever is on turn can resign; online only your side.
  const resignSide = (shared ? view.turn : mySide) as CheckersSide;
  const canResign = !!onResign && !over && resignSide >= 0 && view.players[resignSide] !== cpu;

  return (
    <>
      <Seats
        seats={view.players.map((id, i) => ({
          id,
          color: sideColor(i),
          active: id === current,
          icon: <PieceIcon side={i as CheckersSide} size={16} />,
          value: (
            <>
              {counts[i]}
              <TimerChip
                seconds={clock(i)}
                label={t`${ph({ name: name(id) })}'s time`}
                active={i === view.turn && !over}
              />
            </>
          ),
          valueLabel: t`Pieces`,
        }))}
        name={name}
        you={tagYou ? you : null}
      />
      {extra}
      {!over && (
        <p className="status with-icon">
          {current === you ? t`Your turn` : t`${ph({ name: name(current!) })}'s turn`}
          <PieceIcon side={view.turn} />
          <TimerChip seconds={turnLeft} label={t`Time for the move`} />
        </p>
      )}
      <p className="checkers-notice" aria-live="polite">
        {notices.join(' · ')}
      </p>
      {offerer !== null && !over && (
        <div className="checkers-offer" role="status">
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
      <CheckersBoard
        state={view}
        legal={legal}
        onPlay={onPlay}
        flip={flip}
        halo={current ? sideColor(view.turn) : undefined}
        showForced={view.capture === 'forced'}
      />
      {canResign && (
        <div className="row checkers-actions">
          <Button className="btn small" disabled={!canOffer || !canPlay} onClick={() => onDraw!('offer', view.turn)}>
            <Handshake size={16} aria-hidden /> {t`Offer a draw`}
          </Button>
          <Button className="btn small" onClick={() => setResigning(resignSide)}>
            <Flag size={16} aria-hidden /> {t`Resign`}
          </Button>
        </div>
      )}
      <LeaveGameDialog
        open={resigning !== null && !over}
        title={t`Resign?`}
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
        icon={(id) => <PieceIcon side={view.players.indexOf(id) as CheckersSide} size={44} />}
      />
    </>
  );
}
