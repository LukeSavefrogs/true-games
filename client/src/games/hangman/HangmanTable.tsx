import { ph, t } from '@lingui/core/macro';
import type { HangmanBoardView, HangmanView } from '@veroplay/shared';
import { useEffect, useRef, type ReactNode } from 'react';
import { playSound } from '../../audio';
import { tr } from '../../i18n';
import { HangmanDrawing } from './HangmanDrawing';
import { TimerChip, useCountdown } from '../../components/TimerChip';
import { HangmanKeyboard, HangmanWord, hitsOf, MissCount } from './HangmanParts';
import './hangman.css';

interface Props {
  view: HangmanView;
  board: HangmanBoardView;
  canPlay: boolean;
  onLetter: (letter: string) => void;
  /** Changes with every new state, to restart the countdowns. */
  tick: unknown;
  /** Under the word, e.g. the opponent's progress. */
  aside?: ReactNode;
}

/**
 * Board layout: the drawing at the top left, the word at the top right,
 * the alphabet along the whole bottom.
 */
export function HangmanTable({ view, board, canPlay, onLetter, tick, aside }: Props) {
  useLetterSounds(board);
  const letterLeft = useCountdown(board.timeLeft, tick);
  const wordLeft = useCountdown(view.timeLeft, tick);
  const clue = view.hint
    ? t`Indizio: ${ph({ hint: view.hint })}`
    : view.category
      ? t`Categoria: ${ph({ category: tr(view.category) })}`
      : null;
  return (
    <div className="hm-table">
      <div className="hm-paper">
        <HangmanDrawing misses={board.misses} />
      </div>
      <div className="hm-side">
        {clue && <p className="hm-clue">{clue}</p>}
        {board.revealed && <HangmanWord revealed={board.revealed} word={view.word} over={view.phase === 'over'} />}
        <div className="hm-meta">
          <MissCount misses={board.misses} />
          <TimerChip seconds={letterLeft} label={t`Tempo per la lettera`} />
          <TimerChip seconds={wordLeft} label={t`Tempo per la parola`} />
        </div>
        {aside}
      </div>
      <HangmanKeyboard
        guessed={board.guessed ?? []}
        hits={hitsOf(board.revealed)}
        disabled={!canPlay}
        onLetter={onLetter}
      />
    </div>
  );
}

/** Small summary of a board whose letters are hidden (the opponent in the challenge). */
export function HangmanProgress({ board, name }: { board: HangmanBoardView; name: string }) {
  return (
    <div className="hm-progress">
      <HangmanDrawing misses={board.misses} animate={false} className="mini" />
      <span>
        <b>{name}</b>
        <small className="muted">
          {t`${ph({ found: board.found })}/${ph({ total: board.total })} lettere · ${ph({ misses: board.misses })} errori`}
        </small>
      </span>
    </div>
  );
}

/** A chime for a right letter, a buzz for a wrong one (only on the board shown). */
function useLetterSounds(board: HangmanBoardView) {
  // A new key (another player's board, a new hand) starts counting again.
  const key = `${board.player}:${board.total}`;
  const seen = useRef({ key, found: board.found, misses: board.misses });
  useEffect(() => {
    const before = seen.current;
    seen.current = { key, found: board.found, misses: board.misses };
    if (before.key !== key) return;
    if (board.misses > before.misses) playSound('wrong');
    else if (board.found > before.found) playSound('right');
  }, [key, board.found, board.misses]);
}
