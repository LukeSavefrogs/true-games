import { ph, t } from '@lingui/core/macro';
import type { AirHockeyState, AirHockeyTable as TableStyle } from '@veroplay/shared';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { playSound } from '../../audio';
import { AirHockeyBoard } from './AirHockeyBoard';
import { AirHockeyScore } from './AirHockeyScore';
import { LOOKS } from './look';
import { Seats } from '../../components/Seats';
import './airhockey.css';

interface Props {
  frame: (now: number) => AirHockeyState;
  /** The viewer's seat, -1 for spectators. */
  me: number;
  table: TableStyle;
  /** Ids and names of the two players. */
  players?: [string, string];
  names: [string, string];
  score: [number, number];
  target: number;
  onAim?: (x: number, y: number) => void;
  /** Shown over the table while the game stands still (e.g. a player is away). */
  notice?: string;
  /** On the line below the table: before the target, and at its end. */
  info?: ReactNode;
  tools?: ReactNode;
}

/** Scoreboard, table and the new score that flashes on every goal. */
export function AirHockeyTable(props: Props) {
  const { frame, me, table, players = ['0', '1'], names, score, target, onAim, notice, info, tools } = props;
  const seat = me === 1 ? 1 : 0;
  const flash = useGoalFlash(score);
  const look = LOOKS[table];
  let goalText = '';
  if (flash)
    goalText =
      flash.seat === me ? t`Goal!` : me >= 0 ? t`Goal conceded!` : t`${ph({ name: names[flash.seat] })} scores!`;

  return (
    <div className="ah-wrap">
      {/* Your side is the near one, so you come last. */}
      <Seats
        seats={[1 - seat, seat].map((i) => ({
          id: players[i],
          color: look.mallets[i],
          value: score[i],
          valueLabel: t`Goals`,
        }))}
        name={(id) => names[players.indexOf(id)]}
        you={me >= 0 ? players[me] : null}
      />
      <div className="ah-stage">
        <AirHockeyBoard frame={frame} seat={seat} table={table} onAim={onAim} label={t`Air hockey table`} />
        {notice && (
          <div className="ah-notice" role="status">
            {notice}
          </div>
        )}
        {flash && (
          <div key={flash.key} className="ah-flash" role="status">
            <span className="sr-only">{goalText}</span>
            <AirHockeyScore table={table} seat={seat} score={flash.score} scorer={flash.seat} />
          </div>
        )}
      </div>
      <div className="ah-foot">
        <div className="ah-info">
          {info}
          <span>{t`first to ${ph({ n: target })}`}</span>
        </div>
        {tools}
      </div>
    </div>
  );
}

/** Who just scored and the score it made, for a moment after each goal. */
function useGoalFlash(score: [number, number]) {
  const [flash, setFlash] = useState<{ seat: number; key: number; score: [number, number] } | null>(null);
  const last = useRef(score);
  const [a, b] = score;
  useEffect(() => {
    const [pa, pb] = last.current;
    last.current = [a, b];
    const seat = a > pa ? 0 : b > pb ? 1 : null;
    // A new game started, maybe while the last goal was still showing.
    if (seat === null) return setFlash(null);
    playSound('goal');
    setFlash({ seat, key: a + b, score: [a, b] });
    const timer = setTimeout(() => setFlash(null), 1450);
    return () => clearTimeout(timer);
  }, [a, b]);
  return flash;
}
