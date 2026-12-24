import { ph, t } from '@lingui/core/macro';
import { checkersMoves, type CheckersSide, type CheckersView, type PlayerId } from '@veroplay/shared';
import { Handshake } from 'lucide-react';
import { useMemo, type ReactNode } from 'react';
import { Seats } from '../../components/Seats';
import { TimerChip, useCountdown } from '../../components/TimerChip';
import { SLOW_IDLE, TurnBanner } from '../../components/TurnBanner';
import { CheckersBoard, PieceIcon, sideColor } from './CheckersBoard';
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
  /** The computer answers the offers by itself: no buttons for its side. */
  cpu?: PlayerId;
  /** Changes with every new state, to restart the countdowns. */
  tick: unknown;
  /** Extra line under the players (e.g. the score of local games). */
  extra?: ReactNode;
}

/** Players with their clocks and pieces, the turn, the board, draw offers and the notices of the last move. */
export function CheckersTable({ view, name, you, tagYou = false, canPlay, onPlay, onDraw, cpu, tick, extra }: Props) {
  const over = view.winners !== null;
  const current = over ? null : view.players[view.turn];
  const turnLeft = useCountdown(view.turnLeft, tick);
  const clockLeft = useCountdown(view.clockLeft && !over ? view.clockLeft[view.turn] : null, tick);
  const clock = (i: number) =>
    !view.clockLeft ? null : i === view.turn && !over ? clockLeft : Math.ceil(view.clockLeft[i] / 1000);
  const legal = useMemo(
    () => (canPlay && !over ? checkersMoves(view.board, view.turn, view) : []),
    [canPlay, over, view],
  );
  const counts = [0, 1].map(
    (side) => view.board.filter((p) => p && (side === 0 ? p === 'w' || p === 'W' : p === 'b' || p === 'B')).length,
  );
  // Seen from the side of who plays on this device.
  const mySide = you ? view.players.indexOf(you) : -1;
  const flip = mySide === 1;

  const notices: string[] = [];
  if (view.auto) notices.push(t`Tempo scaduto: mossa a caso`);
  if (!over && view.last?.captured.length) {
    const n = view.last.captured.length;
    notices.push(n === 1 ? t`Presa!` : t`Presa multipla: ${ph({ n })} pezzi!`);
  }
  if (!over && view.last?.promoted) notices.push(t`Pedina promossa a dama!`);
  if (!over && legal.some((m) => m.captured.length) && view.capture === 'forced') notices.push(t`Devi prendere`);
  if (over) {
    const end = {
      pieces: t`Nessun pezzo rimasto`,
      blocked: t`Nessuna mossa possibile`,
      time: t`Tempo scaduto!`,
      agreement: t`Patta per accordo`,
      repetition: t`Patta: stessa posizione ripetuta tre volte`,
      quiet: t`Patta: troppe mosse senza prese né pedine mosse`,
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
                label={t`Tempo di ${ph({ name: name(id) })}`}
                active={i === view.turn && !over}
              />
            </>
          ),
          valueLabel: t`Pezzi`,
        }))}
        name={name}
        you={tagYou ? you : null}
      />
      {extra}
      {!over && (
        <p className="status with-icon">
          {current === you ? t`Tocca a te` : t`Tocca a ${ph({ name: name(current!) })}`}
          <PieceIcon side={view.turn} />
          <TimerChip seconds={turnLeft} label={t`Tempo per la mossa`} />
        </p>
      )}
      <p className="checkers-notice" aria-live="polite">
        {notices.join(' · ')}
      </p>
      {offerer !== null && !over && (
        <div className="checkers-offer" role="status">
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
      <CheckersBoard
        state={view}
        legal={legal}
        onPlay={onPlay}
        flip={flip}
        halo={current ? sideColor(view.turn) : undefined}
        showForced={view.capture === 'forced'}
      />
      {canOffer && canPlay && (
        <Button className="btn small checkers-draw" onClick={() => onDraw!('offer', view.turn)}>
          <Handshake size={16} aria-hidden /> {t`Proponi la patta`}
        </Button>
      )}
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
