import { ph, plural, t } from '@lingui/core/macro';
import type { RpsRound, RpsSign, RpsView } from '@veroplay/shared';
import { Check } from 'lucide-react';
import { tr } from '../../i18n';
import { TimerChip, useCountdown } from '../../components/TimerChip';
import { BeatsChart, beatLine, CHANT, SignIcon, signName } from './signs';
import './rps.css';

interface Props {
  view: RpsView;
  /** Names of the two players, by index. */
  names: [string, string];
  /** Sends a choice; missing for spectators. */
  onPick?: (sign: RpsSign) => void;
  /** Changes with every new state, to restart the countdown. */
  tick: unknown;
  /** From `useReveal`, shared with the parent to hold the end screen. */
  reveal: { chant: number | null; busy: boolean };
  /** Adds "(tu)" to the viewer's name (not needed when it's already "Tu"). */
  markYou?: boolean;
}

/** Rounds won (or won in a row) as dots filling up towards the target. */
function Pips({ filled, total }: { filled: number; total: number }) {
  return (
    <span className="rps-pips" aria-hidden>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={i < filled ? 'on' : ''} />
      ))}
    </span>
  );
}

/** Rounds won and current series after the given rounds. */
function scoreOf(history: RpsRound[]) {
  const wins = [0, 0];
  const series = [0, 0];
  for (const { winner } of history) {
    if (winner === null) continue;
    wins[winner]++;
    series[winner]++;
    series[1 - winner] = 0;
  }
  return { wins, series };
}

export function RpsTable({ view, names, onPick, tick, reveal, markYou = true }: Props) {
  const seconds = useCountdown(view.timeLeft, tick);
  const { chant, busy } = reveal;
  // The viewer on the left; spectators see the first player there.
  const left = view.me >= 0 ? view.me : 0;
  const order = [left, 1 - left];
  const last = view.history[view.history.length - 1];
  // During the chant the last round's winner is still a secret.
  const { wins, series } = chant === null ? view : scoreOf(view.history.slice(0, -1));
  const score = view.streak ? series : wins;
  const over = view.winner !== null;
  const picking = !busy && !over;

  function hand(i: number) {
    if (busy && last) {
      if (chant !== null) return <span className="rps-emoji shake">✊</span>;
      const cls = last.winner === null ? 'draw' : last.winner === i ? 'win' : 'lose';
      return <SignIcon sign={last.signs[i]} className={`reveal ${cls}`} />;
    }
    if (over && last) return <SignIcon sign={last.signs[i]} className={last.winner === i ? 'win' : 'lose'} />;
    if (i === view.me && view.mine) return <SignIcon sign={view.mine} />;
    return view.ready[i] ? (
      <Check size={44} className="rps-ready" aria-label={t`Ha scelto`} />
    ) : (
      <span className="rps-emoji wait">?</span>
    );
  }

  let status: string;
  if (busy && chant !== null) status = tr(CHANT[chant]);
  else if ((busy || over) && last) {
    const [a, b] = last.signs;
    status =
      last.winner === null ? t`Pareggio: si ripete il round` : last.winner === 0 ? beatLine(a, b) : beatLine(b, a);
  } else if (view.me < 0) status = t`I giocatori stanno scegliendo…`;
  else if (view.mine) status = view.ready[1 - view.me] ? '' : t`In attesa di ${ph({ name: names[1 - view.me] })}…`;
  else status = t`Scegli la tua mossa`;

  return (
    <div className="rps-table">
      <div className="rps-score">
        {order.map((i) => (
          <div key={i} className={`rps-player ${over && !busy && view.winner === i ? 'winner' : ''}`}>
            <b>{markYou && i === view.me ? t`${ph({ name: names[i] })} (tu)` : names[i]}</b>
            <Pips filled={score[i]} total={view.target} />
            {view.streak && (
              <small className="muted">{plural(wins[i], { one: '# round vinto', other: '# round vinti' })}</small>
            )}
          </div>
        ))}
      </div>
      <p className="hint rps-goal">
        {view.streak
          ? plural(view.target, { other: 'Vince chi vince # round di fila' })
          : plural(view.target, { other: 'Vince chi arriva per primo a # round' })}
      </p>

      <div className="rps-arena">
        {order.map((i, n) => (
          <div key={i} className={`rps-hand ${n === 1 ? 'mirror' : ''}`}>
            {hand(i)}
          </div>
        ))}
      </div>
      <p className={`status rps-status ${chant !== null ? 'chant' : ''}`} aria-live="polite">
        {status}
      </p>

      {picking && last && !busy && (
        <p className="muted rps-last">
          {t`Ultimo round:`} <SignIcon sign={last.signs[order[0]]} className="small" /> {t`contro`}{' '}
          <SignIcon sign={last.signs[order[1]]} className="small" />
        </p>
      )}

      {picking && onPick && view.me >= 0 && !view.mine && (
        <>
          <TimerChip seconds={seconds} label={t`Tempo per scegliere`} />
          <div className="rps-picker">
            {view.signs.map((s) => {
              const allowed = view.allowed.includes(s);
              return (
                <button
                  key={s}
                  className="rps-pick"
                  disabled={!allowed}
                  title={allowed ? signName(s) : t`Hai giocato ${ph({ sign: signName(s) })} nel round prima`}
                  onClick={() => onPick(s)}
                >
                  <SignIcon sign={s} />
                  <span>{signName(s)}</span>
                </button>
              );
            })}
          </div>
        </>
      )}

      {view.signs.length > 3 && (
        <details className="rps-chart">
          <summary>{t`Chi batte chi`}</summary>
          <BeatsChart signs={view.signs} />
        </details>
      )}
    </div>
  );
}
