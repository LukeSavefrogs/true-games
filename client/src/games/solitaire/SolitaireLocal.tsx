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
import { useFreeTableHere } from '../../net/localPlay';
import { LocalEnd } from '../../components/EndScreen';
import { GameOptionsForm } from '../../components/GameOptionsForm';
import { useEndShown, useHeld } from '../../components/useEndShown';
import { tr } from '../../i18n';
import { SolitaireSolo } from './SolitaireSolo';
import { SolitaireTable } from './SolitaireTable';
import { Button } from '../../components/ui/Button';

const IDS = ['you', 'cpu'];
const LEVEL_NAMES: Record<SolCpuLevel, MessageDescriptor> = {
  easy: msg`Easy`,
  medium: msg`Medium`,
  hard: msg`Hard`,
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
          <h2>{t`Practice against the computer`}</h2>
          <Choice
            label={t`Computer speed`}
            options={(Object.keys(SOL_CPU) as SolCpuLevel[]).map((l) => ({ value: l, label: tr(LEVEL_NAMES[l]) }))}
            value={level}
            onChange={setLevel}
          />
          <GameOptionsForm defs={SOLITAIRE_OPTIONS} values={options} onChange={setOptions} />
          <Button className="btn primary" onClick={() => setPlaying(true)}>
            {t`Start`}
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
  useFreeTableHere();
  const [state, setState] = useSaved<SolitaireState>('state', () => solitaireSetup(IDS, options));
  const [score, setScore] = useSaved('score', { win: 0, loss: 0, draw: 0 });
  const view = useMemo(() => solitaireView(state, 'you'), [state]);
  const result = solitaire.result(state);
  // The cards of your auto-complete reach the foundations first.
  const { shown: showEnd, onBusy } = useEndShown(result !== null);
  // The score waits too: it would give the result away.
  const shownScore = useHeld(score, result !== null && !showEnd);
  const names: Record<string, string> = { you: t`You`, cpu: 'CPU' };

  const [error, setError] = useState<string | null>(null);

  function play(move: SolMove) {
    // Your own board can't change in between, so `state` is enough to check (e.g. "No more moves" refused).
    const refused = solitaire.checkMove(state, move, 'you');
    setError(refused.ok ? null : refused.error);
    if (!refused.ok) return;
    // Applied to the latest state: the computer may have just moved.
    setState((s) => {
      const check = solitaire.checkMove(s, move, 'you');
      return check.ok ? solitaire.applyMove(s, check.move, 'you') : s;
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
    const key = result!.winners.length === 0 ? 'draw' : result!.winners.includes('you') ? 'win' : 'loss';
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
        onBusy={onBusy}
        extra={
          <div className="scoreline">
            <span>
              {t`Won`}: <b>{shownScore.win}</b>
            </span>
            <span>
              {t`Lost`}: <b>{shownScore.loss}</b>
            </span>
            <span>
              {t`Draws`}: <b>{shownScore.draw}</b>
            </span>
          </div>
        }
      />
      {error && !result && <p className="error">{tr(error)}</p>}
      {result && showEnd && <LocalEnd result={result} name={(id) => names[id]} you="you" onRematch={rematch} />}
      <Button className="btn" onClick={onChange}>
        {t`Change options`}
      </Button>
      <p className="hint">{t`Games against the computer don't award leaderboard points.`}</p>
    </div>
  );
}
