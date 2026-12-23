import { plural, ph, t } from '@lingui/core/macro';
import { forza4MoveLimit, type Disc, type Forza4View, type PlayerId } from '@veroplay/shared';
import type { ReactNode } from 'react';
import { Seats } from '../../components/Seats';
import { TimerChip, useCountdown } from '../../components/TimerChip';
import { TurnBanner } from '../../components/TurnBanner';
import { DiscIcon, discColor, Forza4Board } from './Forza4Board';
import './forza4.css';

interface Props {
  view: Forza4View;
  name: (id: PlayerId) => string;
  /**
   * The player using this device: null for spectators, undefined when two
   * people share the device (every turn is announced).
   */
  you?: PlayerId | null;
  /** Adds "(tu)" next to your name (online, where everyone has a real name). */
  tagYou?: boolean;
  canPlay: boolean;
  onPlay: (col: number) => void;
  /** Changes with every new state, to restart the countdowns. */
  tick: unknown;
  /** Extra line under the players (e.g. the score of local games). */
  extra?: ReactNode;
}

/** Players with their clocks, the turn, the board and the notices of the last move. */
export function Forza4Table({ view, name, you, tagYou = false, canPlay, onPlay, tick, extra }: Props) {
  const over = view.winners !== null;
  const current = over ? null : view.players[view.turn];
  const turnLeft = useCountdown(view.turnLeft, tick);
  const clockLeft = useCountdown(view.clockLeft && !over ? view.clockLeft[view.turn] : null, tick);
  const clock = (i: number) =>
    !view.clockLeft ? null : i === view.turn && !over ? clockLeft : Math.ceil(view.clockLeft[i] / 1000);

  const notices: string[] = [];
  if (view.auto) notices.push(t`Tempo scaduto: disco in una colonna a caso`);
  if (view.removed.length) notices.push(t`Riga completa: eliminata!`);
  if (over && view.timedOut) notices.push(t`Tempo scaduto!`);
  const left = forza4MoveLimit(view) - view.moves;

  return (
    <>
      <Seats
        seats={view.players.map((id, i) => ({
          id,
          color: discColor(i),
          active: id === current,
          icon: <DiscIcon disc={i as Disc} size={16} />,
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
      {extra}
      {!over && (
        <p className="status with-icon">
          {current === you ? t`Tocca a te` : t`Tocca a ${ph({ name: name(current!) })}`}
          <DiscIcon disc={view.turn} />
          <TimerChip seconds={turnLeft} label={t`Tempo per la mossa`} />
        </p>
      )}
      {view.mode === 'remove' && !over && (
        <p className="hint">
          {plural(left, { one: 'Ultima mossa prima del pareggio', other: '# mosse prima del pareggio' })}
        </p>
      )}
      <p className="f4-notice" aria-live="polite">
        {notices.join(' · ')}
      </p>
      <Forza4Board
        state={view}
        disabled={!canPlay || over}
        onPlay={onPlay}
        halo={current ? discColor(view.turn) : undefined}
      />
      <TurnBanner
        current={current}
        you={you}
        name={name}
        color={(id) => discColor(view.players.indexOf(id))}
        icon={(id) => <DiscIcon disc={view.players.indexOf(id) as Disc} size={44} />}
      />
    </>
  );
}
