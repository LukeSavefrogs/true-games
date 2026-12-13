import { ph, plural, t } from '@lingui/core/macro';
import { NCC_ANSWER_MAX, NCC_STOP_SECONDS, nccComplete, nccNormalize, type NccAnswers, type NccRound, type NccView } from '@veroplay/shared';
import { Check, Hand } from 'lucide-react';
import type { KeyboardEvent } from 'react';
import { TimerChip, useCountdown } from '../../components/TimerChip';
import { CategoryLabel, LetterTile, PointsBadge } from './categories';
import './ncc.css';

interface Props {
  view: NccView;
  /** Names of the two players, by index. */
  names: [string, string];
  /** The viewer's words being written (sent when the round ends). */
  draft: NccAnswers;
  /** Missing for spectators. */
  onDraft?: (answers: NccAnswers) => void;
  onDone?: () => void;
  onStop?: () => void;
  onNext?: () => void;
  /** Changes with every new state, to restart the countdown. */
  tick: unknown;
  /** Adds "(tu)" to the viewer's name (not needed when it's already "Tu"). */
  markYou?: boolean;
}

/** Words and points of a round, one row per category. */
export function RoundResults({ round, categories, order, names }: { round: NccRound; categories: NccView['categories']; order: number[]; names: string[] }) {
  return (
    <table className="ncc-results">
      <thead>
        <tr>
          <th>
            <LetterTile letter={round.letter} small />
          </th>
          {order.map((i) => (
            <th key={i}>{names[i]}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {categories.map((c, k) => (
          <tr key={c}>
            <td>
              <CategoryLabel category={c} />
            </td>
            {order.map((i) => {
              const cell = round.cells[i][k];
              return (
                <td key={i} className="word">
                  <span className={cell.answer && !cell.valid ? 'invalid' : ''}>{cell.answer || '—'}</span>
                  <PointsBadge points={cell.points} />
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <td>{t`Totale round`}</td>
          {order.map((i) => (
            <td key={i}>{plural(round.points[i], { one: '# punto', other: '# punti' })}</td>
          ))}
        </tr>
      </tfoot>
    </table>
  );
}

export function NccTable({ view, names, draft, onDraft, onDone, onStop, onNext, tick, markYou = true }: Props) {
  const seconds = useCountdown(view.timeLeft, tick);
  const me = view.me;
  // The viewer on the left; spectators see the first player there.
  const left = me >= 0 ? me : 0;
  const order = [left, 1 - left];
  const other = 1 - left;
  const over = view.phase === 'over';
  const playing = view.phase === 'play';
  const last = view.history[view.history.length - 1];
  const canWrite = playing && me >= 0 && !!onDraft && !view.done[me];
  const winner = !over || view.totals[0] === view.totals[1] ? -1 : view.totals[0] > view.totals[1] ? 0 : 1;

  function playerState(i: number): string {
    if (over) return '';
    if (view.phase === 'review') return view.ready[i] ? t`Pronto` : '';
    if (view.stoppedBy === i) return t`STOP!`;
    if (view.done[i]) return t`Ha finito`;
    return t`${ph({ n: view.filled[i] })} di ${ph({ total: view.categories.length })} categorie`;
  }

  // Enter moves to the next category.
  function nextField(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const inputs = [...(e.currentTarget.form?.querySelectorAll('input') ?? [])];
    const at = inputs.indexOf(e.currentTarget);
    inputs[at + 1]?.focus();
  }

  let banner: string | null = null;
  if (playing && view.stoppedBy !== null) {
    banner =
      view.stoppedBy === me
        ? t`Hai premuto STOP!`
        : plural(NCC_STOP_SECONDS, { other: `STOP! ${ph({ name: names[view.stoppedBy] })} ha finito: hai solo # secondi` });
  }

  return (
    <div className="ncc-table">
      <div className="ncc-score">
        {order.map((i) => (
          <div key={i} className={`ncc-player ${winner === i ? 'winner' : ''}`}>
            <b>{markYou && i === me ? t`${ph({ name: names[i] })} (tu)` : names[i]}</b>
            <span className="ncc-total">{view.totals[i]}</span>
            <small className="muted">{playerState(i) || ' '}</small>
          </div>
        ))}
      </div>

      <p className="hint">{t`Round ${ph({ n: view.round })} di ${ph({ total: view.rounds })}`}</p>

      {playing ? (
        <>
          <div className="ncc-head">
            <LetterTile letter={view.letter} />
            <TimerChip seconds={seconds} label={t`Tempo del round`} />
          </div>
          {banner && <p className="ncc-banner">{banner}</p>}

          {me >= 0 && onDraft ? (
            <form className="ncc-form" onSubmit={(e) => e.preventDefault()} autoComplete="off">
              {view.categories.map((c) => {
                const value = draft[c] ?? '';
                // A word that doesn't start with the letter is worth 0: show it at once.
                const off = value.trim() !== '' && !nccNormalize(value).startsWith(view.letter);
                return (
                  <label key={c} className="ncc-row">
                    <CategoryLabel category={c} />
                    <input
                      value={value}
                      maxLength={NCC_ANSWER_MAX}
                      disabled={!canWrite}
                      className={off ? 'off' : ''}
                      placeholder={`${view.letter}…`}
                      spellCheck={false}
                      autoCapitalize="off"
                      enterKeyHint="next"
                      onKeyDown={nextField}
                      onChange={(e) => onDraft({ ...draft, [c]: e.target.value })}
                      aria-invalid={off}
                      title={off ? t`Non inizia con la lettera ${ph({ letter: view.letter })}` : undefined}
                    />
                  </label>
                );
              })}
            </form>
          ) : (
            <p className="status">{t`I giocatori stanno scrivendo…`}</p>
          )}

          {canWrite && (
            <div className="ncc-actions">
              <button className="btn primary with-icon" onClick={onDone}>
                <Check size={18} /> {t`Ho finito`}
              </button>
              {view.stop && (
                <button
                  className="btn ncc-stop with-icon"
                  onClick={onStop}
                  disabled={!nccComplete(view.categories, draft)}
                  title={t`Compila tutte le categorie per premere STOP`}
                >
                  <Hand size={18} /> {t`STOP`}
                </button>
              )}
            </div>
          )}
          {playing && me >= 0 && view.done[me] && (
            <p className="muted">
              {view.done[other] ? '' : t`Parole consegnate. In attesa di ${ph({ name: names[other] })}…`}
            </p>
          )}
        </>
      ) : (
        last && (
          <>
            <RoundResults round={last} categories={view.categories} order={order} names={names} />
            {last.stoppedBy !== null && (
              <p className="hint">{last.stoppedBy === me ? t`Hai premuto STOP` : t`${ph({ name: names[last.stoppedBy] })} ha premuto STOP`}</p>
            )}
            {view.phase === 'review' && (
              <div className="ncc-head">
                <TimerChip seconds={seconds} label={t`Prossimo round tra`} />
                {me >= 0 && onNext && (
                  <button className="btn primary" onClick={onNext} disabled={view.ready[me]}>
                    {view.ready[me] ? t`In attesa di ${ph({ name: names[other] })}…` : t`Prossima lettera`}
                  </button>
                )}
              </div>
            )}
          </>
        )
      )}

      {view.history.length > 1 && (
        <details className="ncc-history">
          <summary>{t`Tutti i round`}</summary>
          <ol>
            {view.history.map((r, n) => (
              <li key={n}>
                <LetterTile letter={r.letter} small />
                {order.map((i) => (
                  <span key={i}>
                    {names[i]}: <b>{r.points[i]}</b>
                  </span>
                ))}
              </li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );
}
