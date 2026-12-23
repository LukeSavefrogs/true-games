import { t } from '@lingui/core/macro';
import {
  defaultOptions,
  rps,
  rpsCpuMove,
  RPS_OPTIONS,
  rpsView,
  type GameOptions,
  type RpsSign,
  type RpsState,
} from '@veroplay/shared';
import { useEffect, useMemo } from 'react';
import type { LocalMode } from '..';
import { SaveScope, useSaved } from '../saveLocal';
import { EndScreen } from '../../components/EndScreen';
import { GameOptionsForm } from '../../components/GameOptionsForm';
import { RpsTable } from './RpsTable';
import { useReveal } from './signs';
import { Button } from '../../components/ui/Button';
import './rps.css';

const IDS = ['tu', 'cpu'];

/** Practice against the computer: options first, then the match. */
export function RpsLocal(_: { mode: LocalMode }) {
  const [options, setOptions] = useSaved<GameOptions>('options', () => defaultOptions(RPS_OPTIONS));
  const [playing, setPlaying] = useSaved('playing', false);

  if (!playing) {
    return (
      <div className="game-area">
        <div className="card stack center rps-setup">
          <h2>{t`Allenamento contro il computer`}</h2>
          <GameOptionsForm defs={RPS_OPTIONS} values={options} onChange={setOptions} />
          <Button className="btn primary" onClick={() => setPlaying(true)}>
            {t`Inizia`}
          </Button>
        </div>
      </div>
    );
  }
  return (
    <SaveScope name="game">
      <RpsCpuGame options={options} onChange={() => setPlaying(false)} />
    </SaveScope>
  );
}

function RpsCpuGame({ options, onChange }: { options: GameOptions; onChange: () => void }) {
  const [state, setState] = useSaved('state', () => rps.setup(IDS, options));
  const [score, setScore] = useSaved('score', { win: 0, loss: 0 });
  const view = useMemo(() => rpsView(state, 'tu'), [state]);
  const reveal = useReveal(state.history.length);

  function advance(next: RpsState) {
    setState(next);
    const r = rps.result(next);
    if (r) setScore((s) => (r.winners.includes('tu') ? { ...s, win: s.win + 1 } : { ...s, loss: s.loss + 1 }));
  }

  function pick(sign: RpsSign) {
    const check = rps.checkMove(state, { sign }, 'tu');
    if (check.ok) advance(rps.applyMove(state, check.move, 'tu'));
  }

  // The computer chooses a moment after the reveal, so you see it "thinking".
  useEffect(() => {
    if (state.winner !== null || state.picks[1] !== null || reveal.busy) return;
    const timer = setTimeout(
      () => advance(rps.applyMove(state, { sign: rpsCpuMove(state, 1) }, 'cpu')),
      500 + Math.random() * 900,
    );
    return () => clearTimeout(timer);
  }, [state, reveal.busy]);

  // Time limit: a random sign for you if you don't choose.
  useEffect(() => {
    const at = rps.deadline!(state);
    if (at === null) return;
    const timer = setTimeout(() => advance(rps.expire!(state, Date.now())), Math.max(0, at - Date.now()));
    return () => clearTimeout(timer);
  }, [state]);

  const over = view.winner !== null && !reveal.busy;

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
      <RpsTable view={view} names={[t`Tu`, 'CPU']} onPick={pick} tick={state} reveal={reveal} markYou={false} />
      {over && (
        <EndScreen outcome={view.winner === 0 ? 'win' : 'loss'} onRematch={() => setState(rps.setup(IDS, options))} />
      )}
      <Button className="btn" onClick={onChange}>
        {t`Cambia opzioni`}
      </Button>
      <p className="hint">{t`Le partite contro il computer non assegnano punti in classifica.`}</p>
    </div>
  );
}
