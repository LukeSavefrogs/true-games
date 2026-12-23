import type { MessageDescriptor } from '@lingui/core';
import { msg, t } from '@lingui/core/macro';
import {
  defaultOptions,
  solCpuMove,
  solitaire,
  solitaireSetup,
  solitaireView,
  SOL_CPU,
  SOLITAIRE_OPTIONS,
  type GameOptions,
  type SolCpuLevel,
  type SolitaireState,
  type SolMove,
} from '@veroplay/shared';
import { useEffect, useMemo, useState } from 'react';
import { Choice } from '../../components/ui/Choice';
import type { LocalMode } from '..';
import { SaveScope, useCountOnce, useSaved } from '../saveLocal';
import { LocalEnd } from '../../components/EndScreen';
import { GameOptionsForm } from '../../components/GameOptionsForm';
import { tr } from '../../i18n';
import { SolitaireSolo } from './SolitaireSolo';
import { SolitaireTable } from './SolitaireTable';
import { Button } from '../../components/ui/Button';

const IDS = ['tu', 'cpu'];
const LEVEL_NAMES: Record<SolCpuLevel, MessageDescriptor> = {
  easy: msg`Facile`,
  medium: msg`Medio`,
  hard: msg`Difficile`,
};

/** Alone (`solo`), or practice against the computer: options first, then the race. */
export function SolitaireLocal({ mode }: { mode: LocalMode }) {
  return mode === 'solo' ? <SolitaireSolo /> : <SolitaireCpu />;
}

function SolitaireCpu() {
  const [options, setOptions] = useSaved<GameOptions>('options', () => defaultOptions(SOLITAIRE_OPTIONS));
  const [level, setLevel] = useSaved<SolCpuLevel>('level', 'medium');
  const [playing, setPlaying] = useSaved('playing', false);

  if (!playing) {
    return (
      <div className="game-area">
        <div className="card stack center sol-setup">
          <h2>{t`Allenamento contro il computer`}</h2>
          <Choice
            label={t`Velocità del computer`}
            options={(Object.keys(SOL_CPU) as SolCpuLevel[]).map((l) => ({ value: l, label: tr(LEVEL_NAMES[l]) }))}
            value={level}
            onChange={setLevel}
          />
          <GameOptionsForm defs={SOLITAIRE_OPTIONS} values={options} onChange={setOptions} />
          <Button className="btn primary" onClick={() => setPlaying(true)}>
            {t`Inizia`}
          </Button>
        </div>
      </div>
    );
  }
  return (
    <SaveScope name="game">
      <SolitaireCpuGame options={options} level={level} onChange={() => setPlaying(false)} />
    </SaveScope>
  );
}

interface GameProps {
  options: GameOptions;
  level: SolCpuLevel;
  onChange: () => void;
}

function SolitaireCpuGame({ options, level, onChange }: GameProps) {
  const [state, setState] = useSaved<SolitaireState>('state', () => solitaireSetup(IDS, options));
  const [score, setScore] = useSaved('score', { win: 0, loss: 0, draw: 0 });
  const view = useMemo(() => solitaireView(state, 'tu'), [state]);
  const result = solitaire.result(state);
  const names: Record<string, string> = { tu: t`Tu`, cpu: 'CPU' };

  const [error, setError] = useState<string | null>(null);

  function play(move: SolMove) {
    // Your own board can't change in between, so `state` is enough to check (e.g. "Non ho più mosse" refused).
    const refused = solitaire.checkMove(state, move, 'tu');
    setError(refused.ok ? null : refused.error);
    if (!refused.ok) return;
    // Applied to the latest state: the computer may have just moved.
    setState((s) => {
      const check = solitaire.checkMove(s, move, 'tu');
      return check.ok ? solitaire.applyMove(s, check.move, 'tu') : s;
    });
  }

  // The computer plays its own board at its pace, whatever you do on yours.
  const cpu = state.boards[1];
  useEffect(() => {
    if (state.winners !== null || cpu.stuck) return;
    const pause = SOL_CPU[level].pauseMs * (0.7 + Math.random() * 0.6);
    const timer = setTimeout(() => {
      setState((s) => {
        if (s.winners !== null) return s;
        const check = solitaire.checkMove(s, solCpuMove(s.boards[1].board, level), 'cpu');
        return check.ok ? solitaire.applyMove(s, check.move, 'cpu') : s;
      });
    }, pause);
    return () => clearTimeout(timer);
  }, [cpu, state.winners, level]);

  // Time limits.
  useEffect(() => {
    const at = solitaire.deadline!(state);
    if (at === null) return;
    const timer = setTimeout(() => setState((s) => solitaire.expire!(s, Date.now())), Math.max(0, at - Date.now()));
    return () => clearTimeout(timer);
  }, [state.deadline, state.winners]);

  // Counts every game once, however it ended (your move, the computer's, the clock).
  useCountOnce(!!result, () => {
    const key = result!.winners.length === 0 ? 'draw' : result!.winners.includes('tu') ? 'win' : 'loss';
    setScore((s) => ({ ...s, [key]: s[key] + 1 }));
  });

  function rematch() {
    setState(solitaireSetup(IDS, options));
  }

  return (
    <div className="game-area">
      <SolitaireTable
        view={view}
        name={(id) => names[id]}
        disabled={result !== null}
        onMove={play}
        tick={state}
        extra={
          <div className="scoreline">
            <span>
              {t`Vinte`}: <b>{score.win}</b>
            </span>
            <span>
              {t`Perse`}: <b>{score.loss}</b>
            </span>
            <span>
              {t`Pari`}: <b>{score.draw}</b>
            </span>
          </div>
        }
      />
      {error && !result && <p className="error">{tr(error)}</p>}
      {result && <LocalEnd result={result} name={(id) => names[id]} you="tu" onRematch={rematch} />}
      <Button className="btn" onClick={onChange}>
        {t`Cambia opzioni`}
      </Button>
      <p className="hint">{t`Le partite contro il computer non assegnano punti in classifica.`}</p>
    </div>
  );
}
