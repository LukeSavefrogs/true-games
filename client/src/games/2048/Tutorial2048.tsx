import type { MessageDescriptor } from '@lingui/core';
import { msg, t } from '@lingui/core/macro';
import { g2048Move, type G2048Dir, type G2048State } from '@veroplay/shared';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, Play, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { playSound } from '../../audio';
import { tr } from '../../i18n';
import { Board2048, tilesAfter, tilesOf, type Tile } from './Board2048';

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
    ask: msg`Scorri verso destra (o premi →): tutte le tessere scivolano fino al bordo.`,
    done: msg`Visto? Dopo ogni mossa compare una nuova tessera, un 2 o a volte un 4.`,
  },
  {
    rows: ['0 0 0 0', '2 0 2 0', '0 0 0 0', '0 4 0 0'],
    dir: 'left',
    ask: msg`Due tessere uguali che si scontrano si fondono in una sola: scorri verso sinistra per unire i due 2.`,
    done: msg`2 + 2 = 4: il valore della nuova tessera si aggiunge al punteggio.`,
  },
  {
    rows: ['0 8 0 0', '0 0 0 0', '0 8 0 0', '0 4 2 0'],
    dir: 'up',
    ask: msg`Ora scorri verso l'alto per unire i due 8.`,
    done: msg`Ottimo! Continua a fondere: 16, 32, 64… fino a 2048. Tieni la tessera più grande in un angolo e non riempire la griglia.`,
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
export function Tutorial2048({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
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

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) {
      show(0);
      d.showModal();
    } else if (!open && d.open) d.close();
  }, [open]);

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
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const dir = KEYS[e.code];
      if (!dir || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      move(dir);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const lesson = LESSONS[step];
  const Arrow = lesson ? ARROWS[lesson.dir] : null;
  return (
    <dialog
      ref={dialog}
      className="modal g2048-tutorial"
      aria-label={t`Tutorial`}
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && dialog.current.close()}
    >
      <div className="rules-head">
        <h2>{t`Tutorial`}</h2>
        <button className="icon-btn" onClick={() => dialog.current?.close()} aria-label={t`Chiudi`}>
          <X size={18} />
        </button>
      </div>
      {lesson ? (
        <div className="stack center">
          <p className="g2048-tutorial-step hint">{t`Passo ${step + 1} di ${LESSONS.length}`}</p>
          <p className="g2048-tutorial-text" aria-live="polite">
            {done ? tr(lesson.done) : tr(lesson.ask)}
          </p>
          <div className="g2048-tutorial-board">
            <Board2048 tiles={tiles} onMove={move} small label={t`Griglia del tutorial`} />
            {!done && Arrow && (
              <span className={`g2048-tutorial-arrow to-${lesson.dir}`} aria-hidden>
                <Arrow size={36} />
              </span>
            )}
          </div>
          {wrong && !done && <p className="hint">{t`Non in quella direzione: segui la freccia.`}</p>}
          {done && (
            <button className="btn primary" autoFocus onClick={() => show(step + 1)}>
              <Check size={18} /> {t`Avanti`}
            </button>
          )}
        </div>
      ) : (
        <div className="stack center">
          <p className="g2048-tutorial-text">
            {t`Hai capito tutto! Se una mossa non ti convince, Annulla mossa la toglie (solo l'ultima). La partita finisce quando la griglia è piena e non si può più fondere niente.`}
          </p>
          <button className="btn primary" autoFocus onClick={() => dialog.current?.close()}>
            <Play size={18} /> {t`Gioca`}
          </button>
        </div>
      )}
    </dialog>
  );
}
