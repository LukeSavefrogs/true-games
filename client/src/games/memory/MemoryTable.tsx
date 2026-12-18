import { plural, ph, t } from '@lingui/core/macro';
import type { MemoryView, PlayerId, Seat } from '@veroplay/shared';
import type { ReactNode } from 'react';
import { playSound, useOnIncrease } from '../../audio';
import { TimerChip, useCountdown } from '../../components/TimerChip';
import { TurnBanner } from '../../components/TurnBanner';
import { MemoryBoard } from './MemoryBoard';
import { SeatIcon, seatColor, useReveal } from './MemoryCard';
import './memory.css';

interface Props {
  view: MemoryView;
  name: (id: PlayerId) => string;
  /**
   * The player using this device: null for spectators, undefined when two
   * people share the device (every turn is announced).
   */
  you?: PlayerId | null;
  /** Adds "(tu)" next to your name (online, where everyone has a real name). */
  tagYou?: boolean;
  /** It's this device's turn (the pause after an attempt is handled here). */
  canPlay: boolean;
  onPlay: (cell: number) => void;
  /** Changes with every new state, to restart the countdowns. */
  tick: unknown;
  /** Extra line under the players (e.g. the score of local games). */
  extra?: ReactNode;
}

/** Players with their pairs, the turn, the grid and the notices of the last attempt. */
export function MemoryTable({ view, name, you, tagYou = false, canPlay, onPlay, tick, extra }: Props) {
  const over = view.winners !== null;
  const revealing = useReveal(view.attempts, view.last !== null);
  // A card turned: the first of an attempt, then the second (with a chime for a pair).
  useOnIncrease(view.flipped.length, () => playSound('flip'));
  useOnIncrease(view.attempts, () => {
    // An attempt also ends when time runs out: no card turned then.
    if (view.auto) return;
    playSound('flip');
    if (view.last?.match) playSound('match', 350);
  });
  const current = over ? null : view.players[view.turn];
  const turnLeft = useCountdown(view.turnLeft, tick);
  const label = (id: PlayerId) => (tagYou && id === you ? t`${ph({ name: name(id) })} (tu)` : name(id));

  let notice = '';
  if (view.auto) notice = t`Tempo scaduto: turno perso`;
  else if (view.last?.match) {
    notice = over || view.turns === 'alternate' ? t`Coppia!` : t`Coppia! Si continua`;
  }

  return (
    <>
      <div className="scoreline mem-players">
        {view.players.map((id, i) => (
          <span key={id} className={`with-icon ${id === current ? 'active' : ''}`}>
            <SeatIcon seat={i} /> {label(id)}
            <b className={`mem-pile mem-s${i}`} title={plural(view.scores[i], { one: '# coppia', other: '# coppie' })}>
              {view.scores[i]}
            </b>
          </span>
        ))}
      </div>
      {extra}
      {!over && (
        <p className="status with-icon">
          {current === you ? t`Tocca a te` : t`Tocca a ${ph({ name: name(current!) })}`}
          <SeatIcon seat={view.turn} />
          <TimerChip seconds={revealing ? null : turnLeft} label={t`Tempo per il turno`} />
        </p>
      )}
      <p className="mem-notice" aria-live="polite">
        {notice}
      </p>
      <MemoryBoard
        view={view}
        revealing={revealing}
        disabled={!canPlay || over || revealing}
        onPlay={onPlay}
        name={name}
        halo={current ? seatColor(view.turn) : undefined}
      />
      <TurnBanner
        current={current}
        you={you}
        name={name}
        settling={revealing}
        paused={revealing}
        color={(id) => seatColor(view.players.indexOf(id))}
        icon={(id) => <SeatIcon seat={view.players.indexOf(id) as Seat} size={44} />}
      />
    </>
  );
}
