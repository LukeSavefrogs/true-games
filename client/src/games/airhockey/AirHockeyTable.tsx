import { ph, t } from '@lingui/core/macro';
import type { AirHockeyState, AirHockeyTable as TableStyle } from '@veroplay/shared';
import { useEffect, useRef, useState } from 'react';
import { playSound } from '../../audio';
import { AirHockeyBoard, LOOKS } from './AirHockeyBoard';
import './airhockey.css';

interface Props {
  frame: (now: number) => AirHockeyState;
  /** The viewer's seat, -1 for spectators. */
  me: number;
  table: TableStyle;
  names: [string, string];
  score: [number, number];
  target: number;
  onAim?: (x: number, y: number) => void;
  /** Shown over the table while the game stands still (e.g. a player is away). */
  notice?: string;
}

/** Scoreboard, table and the "Gol!" that flashes on every goal. */
export function AirHockeyTable({ frame, me, table, names, score, target, onAim, notice }: Props) {
  const seat = me === 1 ? 1 : 0;
  const flash = useGoalFlash(score);
  const look = LOOKS[table];
  const side = (i: number) => (
    <div className={`ah-side${i === seat ? ' mine' : ''}`}>
      <span className="ah-dot" style={{ background: look.mallets[i] }} aria-hidden />
      <span className="ah-name">{i === me ? t`Tu` : names[i]}</span>
      <b key={score[i]} className="ah-goals">
        {score[i]}
      </b>
    </div>
  );
  let goalText = '';
  if (flash)
    goalText = flash.seat === me ? t`Gol!` : me >= 0 ? t`Gol subito!` : t`Gol di ${ph({ name: names[flash.seat] })}!`;

  return (
    <div className="ah-wrap">
      <div className="ah-score">
        {side(1 - seat)}
        <span className="ah-target">{t`a ${ph({ n: target })} gol`}</span>
        {side(seat)}
      </div>
      <div className="ah-stage">
        <AirHockeyBoard frame={frame} seat={seat} table={table} onAim={onAim} label={t`Tavolo da air hockey`} />
        {notice && (
          <div className="ah-notice" role="status">
            {notice}
          </div>
        )}
        {flash && (
          <div key={flash.key} className={`ah-flash ${flash.seat === me || me < 0 ? 'good' : 'bad'}`} role="status">
            {goalText}
          </div>
        )}
      </div>
    </div>
  );
}

/** Who just scored, for a moment after each goal. */
function useGoalFlash(score: [number, number]) {
  const [flash, setFlash] = useState<{ seat: number; key: number } | null>(null);
  const last = useRef(score);
  const [a, b] = score;
  useEffect(() => {
    const [pa, pb] = last.current;
    last.current = [a, b];
    const seat = a > pa ? 0 : b > pb ? 1 : null;
    if (seat === null) return;
    playSound('goal');
    setFlash({ seat, key: a + b });
    const timer = setTimeout(() => setFlash(null), 1300);
    return () => clearTimeout(timer);
  }, [a, b]);
  return flash;
}
