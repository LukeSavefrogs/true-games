import type { MessageDescriptor } from '@lingui/core';
import { msg, t } from '@lingui/core/macro';
import { g2048Move, type G2048Dir, type G2048State } from '@veroplay/shared';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { playSound } from '../../audio';
import { Dialog } from '../../components/Dialog';
import { tr } from '../../i18n';
import { Board2048, tilesAfter, tilesOf, type Tile } from './Board2048';
import { Button } from '../../components/ui/Button';

interface Lesson {
  /** Rows of the grid, like '2 0 2 0'. */
  rows: string[];
  dir: G2048Dir;
  ask: MessageDescriptor;
  done: MessageDescriptor;
}

const LESSONS: Lesson[] = [
  {
    rows: ['0 0 0 0', '2 0 0 0', '0 0 0 0', '0 0 0 0'],
    dir: 'right',
    ask: msg`Swipe right (or press →): every tile slides to the edge.`,
    done: msg`See? After every move a new tile appears, a 2 or sometimes a 4.`,
  },
  {
    rows: ['0 0 0 0', '2 0 2 0', '0 0 0 0', '0 4 0 0'],
    dir: 'left',
    ask: msg`Two equal tiles that collide merge into one: swipe left to join the two 2s.`,
    done: msg`2 + 2 = 4: the value of the new tile is added to your score.`,
  },
  {
    rows: ['0 8 0 0', '0 0 0 0', '0 8 0 0', '0 4 2 0'],
    dir: 'up',
    ask: msg`Now swipe up to join the two 8s.`,
    done: msg`Great! Keep merging: 16, 32, 64… up to 2048. Keep the biggest tile in a corner and don't fill up the grid.`,
  },
];

const ARROWS = { up: ArrowUp, down: ArrowDown, left: ArrowLeft, right: ArrowRight };

const KEYS: Record<string, G2048Dir> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
};

const lessonState = (l: Lesson): G2048State => ({
  cells: l.rows.flatMap((r) => r.split(' ').map(Number)),
  score: 0,
  moves: 0,
  won: false,
  over: false,
  seed: 7,
});

/** A short guided game: each step asks for a swipe and shows what it does. */
export function Tutorial2048({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState(0);
  const [tiles, setTiles] = useState<Tile[]>(() => tilesOf(lessonState(LESSONS[0]).cells));
  const [done, setDone] = useState(false);
  const [wrong, setWrong] = useState(false);
  const latest = useRef({ step, done });
  latest.current = { step, done };

  function show(i: number) {
    setStep(i);
    setDone(false);
    setWrong(false);
    if (i < LESSONS.length) setTiles(tilesOf(lessonState(LESSONS[i]).cells));
  }

  function move(dir: G2048Dir) {
    const { step: i, done: finished } = latest.current;
    const lesson = LESSONS[i];
    if (!lesson || finished) return;
    if (dir !== lesson.dir) {
      setWrong(true);
      return;
    }
    const res = g2048Move(lessonState(lesson), dir)!;
    playSound(res.step.merged.length ? 'place' : 'swish', 0, res.step.merged.length ? 0.7 : 0.25);
    setTiles((ts) => tilesAfter(ts, res.step, res.state.cells));
    setDone(true);
    setWrong(false);
  }

  // Keyboard, while the tutorial is open (the game ignores keys under a dialog).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const dir = KEYS[e.code];
      if (!dir || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      move(dir);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const lesson = LESSONS[step];
  const Arrow = lesson ? ARROWS[lesson.dir] : null;
  return (
    <Dialog title={t`Tutorial`} className="g2048-tutorial" onClose={onClose}>
      {lesson ? (
        <div className="stack center">
          <p className="g2048-tutorial-step hint">{t`Step ${step + 1} of ${LESSONS.length}`}</p>
          <p className="g2048-tutorial-text" aria-live="polite">
            {done ? tr(lesson.done) : tr(lesson.ask)}
          </p>
          <div className="g2048-tutorial-board">
            <Board2048 tiles={tiles} onMove={move} small label={t`Tutorial grid`} />
            {!done && Arrow && (
              <span className={`g2048-tutorial-arrow to-${lesson.dir}`} aria-hidden>
                <Arrow size={36} />
              </span>
            )}
          </div>
          {wrong && !done && <p className="hint">{t`Not that way: follow the arrow.`}</p>}
          {done && (
            <Button className="btn primary" autoFocus onClick={() => show(step + 1)}>
              <Check size={18} /> {t`Next`}
            </Button>
          )}
        </div>
      ) : (
        <div className="stack center">
          <p className="g2048-tutorial-text">
            {t`You've got it! If you don't like a move, Undo move takes it back (only the last one). The game ends when the grid is full and nothing can merge anymore.`}
          </p>
          <Button className="btn primary" autoFocus onClick={onClose}>
            <Play size={18} /> {t`Play`}
          </Button>
        </div>
      )}
    </Dialog>
  );
}
