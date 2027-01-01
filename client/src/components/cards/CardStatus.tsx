import type { ReactNode } from 'react';
import './cardStatus.css';

interface Props {
  /** What you can do now, if anything. */
  status: ReactNode;
  /** The time left for the move. */
  timer?: ReactNode;
  /** What has just happened, the last thing at the end. */
  notes: ReactNode[];
  /** Changes with every update, so the notes are read again. */
  seq: number;
  /** The game has ended: `status` is the result. */
  done?: boolean;
}

/** The words over a card table, in a place that never changes height: what you can do and, in the room left, what has just happened. */
export function CardStatus({ status, timer, notes, seq, done = false }: Props) {
  return (
    <div className="card-status">
      {(status || timer) && (
        <p className={`status with-icon ${done ? 'done' : ''}`}>
          {status}
          {timer}
        </p>
      )}
      <div className="card-notes" aria-live="polite">
        {notes.map(
          (n, i) =>
            i >= notes.length - (status ? 2 : 3) && (
              <p key={`${seq}-${i}`} className="with-icon">
                {n}
              </p>
            ),
        )}
      </div>
    </div>
  );
}
