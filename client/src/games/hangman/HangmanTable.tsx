import type { HangmanBoardView, HangmanView } from '@veroplay/shared';
import type { ReactNode } from 'react';
import { HangmanDrawing } from './HangmanDrawing';
import { HangmanKeyboard, HangmanWord, hitsOf, MissCount, TimerChip, useCountdown } from './HangmanParts';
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
  const letterLeft = useCountdown(board.timeLeft, tick);
  const wordLeft = useCountdown(view.timeLeft, tick);
  const clue = view.hint ? `Indizio: ${view.hint}` : view.category ? `Categoria: ${view.category}` : null;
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
          <TimerChip seconds={letterLeft} label="Tempo per la lettera" />
          <TimerChip seconds={wordLeft} label="Tempo per la parola" />
        </div>
        {aside}
      </div>
      <HangmanKeyboard guessed={board.guessed ?? []} hits={hitsOf(board.revealed)} disabled={!canPlay} onLetter={onLetter} />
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
          {board.found}/{board.total} lettere · {board.misses} errori
        </small>
      </span>
    </div>
  );
}
