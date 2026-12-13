import { t } from '@lingui/core/macro';
import {
  defaultOptions,
  ncc,
  nccComplete,
  nccCpuAnswers,
  NCC_OPTIONS,
  nccView,
  type GameOptions,
  type NccAnswers,
  type NccMove,
  type NccState,
} from '@veroplay/shared';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { LocalMode } from '..';
import { EndScreen } from '../../components/EndScreen';
import { GameOptionsForm } from '../../components/GameOptionsForm';
import { NccTable } from './NccTable';
import './ncc.css';

const IDS = ['tu', 'cpu'];

/** Practice against the computer: options first, then the match. */
export function NccLocal(_: { mode: LocalMode }) {
  const [options, setOptions] = useState<GameOptions>(() => defaultOptions(NCC_OPTIONS));
  const [playing, setPlaying] = useState(false);

  if (!playing) {
    return (
      <div className="game-area">
        <div className="card stack center ncc-setup">
          <h2>{t`Allenamento contro il computer`}</h2>
          <p className="hint">{t`Scegli tempo, round e categorie: le parole sono in italiano.`}</p>
          <GameOptionsForm defs={NCC_OPTIONS} values={options} onChange={setOptions} />
          <button className="btn primary" onClick={() => setPlaying(true)}>
            {t`Inizia`}
          </button>
        </div>
      </div>
    );
  }
  return <NccCpuGame options={options} onChange={() => setPlaying(false)} />;
}

/** Applies a move if the rules allow it (e.g. not after the round ended). */
function tryMove(s: NccState, move: unknown, player: string): NccState {
  const check = ncc.checkMove(s, move, player);
  return check.ok ? ncc.applyMove(s, check.move as NccMove, player) : s;
}

function NccCpuGame({ options, onChange }: { options: GameOptions; onChange: () => void }) {
  const [state, setState] = useState(() => ncc.setup(IDS, options));
  const [draft, setDraft] = useState<NccAnswers>({});
  const [score, setScore] = useState({ win: 0, loss: 0 });
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const view = useMemo(() => nccView(state, 'tu'), [state]);
  const round = `${state.history.length}:${state.letter}`;

  // A new round starts with an empty sheet.
  useEffect(() => {
    if (state.phase === 'play') setDraft({});
  }, [round, state.phase === 'play']);

  // The computer writes its words one at a time, then hands them in at a random moment (with STOP, if it can).
  useEffect(() => {
    if (state.phase !== 'play') return;
    const answers = nccCpuAnswers(state);
    const stop = state.stop && nccComplete(state.categories, answers) && Math.random() < 0.6;
    const finish = state.seconds * 1000 * (0.45 + Math.random() * 0.45);
    const written = Object.entries(answers);
    const timers = written.map((_, k) => {
      const partial = Object.fromEntries(written.slice(0, k + 1));
      return setTimeout(() => setState((s) => tryMove(s, { answers: partial }, 'cpu')), (finish * (k + 1)) / (written.length + 1));
    });
    timers.push(
      setTimeout(() => setState((s) => tryMove(s, stop ? { answers, stop: true } : { answers, done: true }, 'cpu')), finish),
    );
    return () => timers.forEach(clearTimeout);
  }, [round]);

  // While reviewing, the computer is ready at once: "Prossima lettera" moves on.
  useEffect(() => {
    if (state.phase === 'review' && !state.ready[1]) setState((s) => tryMove(s, { next: true }, 'cpu'));
  }, [state]);

  // Time limits: your words as they are when time runs out.
  useEffect(() => {
    const at = ncc.deadline!(state);
    if (at === null) return;
    const timer = setTimeout(
      () =>
        setState((s) => {
          const mine = s.phase === 'play' && !s.done[0] ? tryMove(s, { answers: draftRef.current }, 'tu') : s;
          return ncc.expire!(mine, Date.now());
        }),
      Math.max(0, at - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [state]);

  // Games won and lost in this session.
  useEffect(() => {
    const r = ncc.result(state);
    if (!r || r.winners.length === 0) return;
    setScore((s) => (r.winners.includes('tu') ? { ...s, win: s.win + 1 } : { ...s, loss: s.loss + 1 }));
  }, [state.phase === 'over']);

  const [mine, cpu] = state.totals;
  return (
    <div className="game-area">
      <div className="scoreline">
        <span>
          {t`Vinte:`} <b>{score.win}</b>
        </span>
        <span>
          {t`Perse:`} <b>{score.loss}</b>
        </span>
      </div>
      <NccTable
        view={view}
        names={[t`Tu`, 'CPU']}
        draft={draft}
        onDraft={setDraft}
        onDone={() => setState((s) => tryMove(s, { answers: draft, done: true }, 'tu'))}
        onStop={() => setState((s) => tryMove(s, { answers: draft, stop: true }, 'tu'))}
        onNext={() => setState((s) => tryMove(s, { next: true }, 'tu'))}
        tick={state}
        markYou={false}
      />
      {state.phase === 'over' && (
        <EndScreen outcome={mine === cpu ? 'draw' : mine > cpu ? 'win' : 'loss'} onRematch={() => setState(ncc.setup(IDS, options))} />
      )}
      <button className="btn" onClick={onChange}>
        {t`Cambia opzioni`}
      </button>
      <p className="hint">{t`Le partite contro il computer non assegnano punti in classifica.`}</p>
    </div>
  );
}
