import { t, ph } from '@lingui/core/macro';
import { useEffect, useMemo, useRef, useState } from 'react';
import { playSound, reducedMotion } from '../../audio';
import { CRIBBAGE } from '../../components/cards/timing';
import { cribbageTrack } from './track';

/** The points shown by the front pegs: they walk one hole at a time up to `scores`. */
export function usePegs(scores: readonly number[]) {
  const [shown, setShown] = useState(() => [...scores]);
  const key = scores.join();
  // A new game starts from the beginning at once, and with less motion the pegs don't walk.
  const jump = reducedMotion() || scores.some((s, i) => s < shown[i]);
  const walking = shown.join() !== key;
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for the scores
  useEffect(() => {
    if (!walking) return;
    if (jump) {
      setShown([...scores]);
      return;
    }
    const timer = setTimeout(() => setShown((at) => at.map((n, i) => Math.min(scores[i], n + 1))), CRIBBAGE.pegStepMs);
    return () => clearTimeout(timer);
  }, [shown, key, jump, walking]);

  // The peg goes into the wood when it gets there.
  const was = useRef(walking);
  useEffect(() => {
    if (was.current && !walking && scores.some((s) => s > 0)) playSound('wood');
    was.current = walking;
  });
  return { shown, walking };
}

interface Props {
  target: number;
  /** Where the front pegs are. */
  shown: readonly number[];
  previous: readonly number[];
  names: readonly string[];
  colors: readonly string[];
}

/** The wooden pegboard: each player has two pegs, and the back one shows the score before the last points. */
export function CribbageBoard({ target, shown, previous, names, colors }: Props) {
  const track = useMemo(() => cribbageTrack(target), [target]);
  const holes = useMemo(
    () =>
      [0, 1].flatMap((seat) => [
        track.start(seat),
        ...Array.from({ length: target }, (_, points) => track.hole(points, seat)),
      ]),
    [track, target],
  );
  const finish = track.hole(target, 0);
  const label = names.map((name, i) => t`${ph({ name })}: ${ph({ n: shown[i] })} of ${ph({ target })}`).join(', ');
  return (
    <svg className="cb-board" viewBox={`0 0 ${track.width} ${track.height}`} role="img" aria-label={label}>
      <rect className="cb-wood" x={1} y={1} width={track.width - 2} height={track.height - 2} rx={12} />
      {track.lanes.map((d, seat) => (
        <path key={seat} className="cb-lane" d={d} style={{ stroke: colors[seat] }} />
      ))}
      {track.marks.map(([a, b], i) => (
        <line key={i} className="cb-mark" x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
      ))}
      {holes.map((h, i) => (
        <circle key={i} className="cb-hole" cx={h.x} cy={h.y} r={1.7} />
      ))}
      <circle className="cb-finish" cx={finish.x} cy={finish.y} r={6} />
      <circle className="cb-hole" cx={finish.x} cy={finish.y} r={2.4} />
      {[0, 1].map((seat) => {
        const front = track.hole(shown[seat], seat);
        // Before the second score, the back peg waits at the start.
        const back =
          previous[seat] > 0 && previous[seat] < shown[seat] ? track.hole(previous[seat], seat) : track.start(seat);
        return (
          <g key={seat} style={{ color: colors[seat] }}>
            {[back, front].map((at, i) => (
              <g
                key={i}
                className={`cb-peg ${i ? 'front' : ''}`}
                style={{ transform: `translate(${at.x}px, ${at.y}px)` }}
              >
                <ellipse className="cb-peg-shadow" cx={1.5} cy={2} rx={4.6} ry={3.8} />
                <circle className="cb-peg-body" r={4.6} />
                <circle className="cb-peg-shine" cx={-1.3} cy={-1.4} r={1.4} />
              </g>
            ))}
          </g>
        );
      })}
    </svg>
  );
}
