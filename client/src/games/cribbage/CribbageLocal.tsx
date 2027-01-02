import type { MessageDescriptor } from '@lingui/core';
import { t, ph, msg } from '@lingui/core/macro';
import {
  cribbage,
  CRIBBAGE_OPTIONS,
  cribbageCpuMove,
  cribbageCurrent,
  cribbageOptions,
  cribbageView,
  type CribbageLevel,
  type CribbageMove,
  type CribbageState,
  type GameOptions,
  type PlayerId,
} from '@veroplay/shared';
import { useEffect, useMemo } from 'react';
import type { LocalMode } from '..';
import { LocalEnd } from '../../components/EndScreen';
import { GameOptionsForm } from '../../components/GameOptionsForm';
import { FLIGHT } from '../../components/cards/timing';
import { Button } from '../../components/ui/Button';
import { Choice } from '../../components/ui/Choice';
import { useEndShown } from '../../components/useEndShown';
import { tr } from '../../i18n';
import { CPU_THINK_MS, varyCpuPause } from '../cpuTiming';
import { SaveScope, useCountOnce, useSaved } from '../saveLocal';
import { CribbageTable } from './CribbageTable';

const LEVELS: Record<CribbageLevel, MessageDescriptor> = {
  easy: msg`Easy`,
  medium: msg`Medium`,
  hard: msg`Hard`,
};

/** Against the CPU only: the hands are secret, so there is no game on one device. */
export function CribbageLocal(_: { mode: LocalMode }) {
  const [options, setOptions] = useSaved<GameOptions>('options', () => ({ ...cribbageOptions() }));
  const [level, setLevel] = useSaved<CribbageLevel>('level', 'medium');
  const [playing, setPlaying] = useSaved('playing', false);

  if (!playing) {
    return (
      <div className="game-area">
        <div className="card stack center">
          <h2>{t`Practice against the computer`}</h2>
          <GameOptionsForm defs={CRIBBAGE_OPTIONS} values={options} onChange={setOptions} />
          <h3>{t`Difficulty`}</h3>
          <Choice
            label={t`Difficulty`}
            options={(Object.keys(LEVELS) as CribbageLevel[]).map((l) => ({ value: l, label: tr(LEVELS[l]) }))}
            value={level}
            onChange={setLevel}
          />
          <Button className="btn primary" onClick={() => setPlaying(true)}>
            {t`Start`}
          </Button>
          <p className="hint">
            {t`Make 15s, pairs and runs to move your pegs. The first to the last hole of the board wins.`}
          </p>
        </div>
      </div>
    );
  }
  return (
    <SaveScope name="game">
      <CribbageCpuGame level={level} options={options} onChange={() => setPlaying(false)} />
    </SaveScope>
  );
}

function CribbageCpuGame({
  level,
  options,
  onChange,
}: {
  level: CribbageLevel;
  options: GameOptions;
  onChange: () => void;
}) {
  const [round, setRound] = useSaved('round', 0);
  const [state, setState] = useSaved<CribbageState>('state', () => cribbage.setup(['you', 'cpu'], options));
  const [score, setScore] = useSaved('score', { win: 0, loss: 0 });
  const view = useMemo(() => cribbageView(state, 'you'), [state]);
  const result = cribbage.result(state);
  const { shown: ended, onBusy } = useEndShown(result !== null);
  const name = (id: PlayerId) => (id === 'you' ? t`You` : t`CPU`);

  function play(move: CribbageMove, player: PlayerId) {
    setState((s) => {
      const check = cribbage.checkMove(s, move, player);
      if (!check.ok) return s;
      const next = cribbage.applyMove(s, check.move, player);
      // The CPU doesn't need time to read a count.
      return move.type === 'ready' && player === 'you' ? cribbage.applyMove(next, move, 'cpu') : next;
    });
  }

  // Wins and losses, once per game.
  useCountOnce(!!result, () =>
    setScore((s) => (result!.winners.includes('you') ? { ...s, win: s.win + 1 } : { ...s, loss: s.loss + 1 })),
  );

  // The pause after the last card, and the time limit of a move. A count stays until you go on.
  useEffect(() => {
    const at = cribbage.deadline!(state);
    if (at === null || state.phase === 'show') return;
    const timer = setTimeout(() => setState((s) => cribbage.expire!(s, Date.now())), Math.max(0, at - Date.now()));
    return () => clearTimeout(timer);
  }, [state]);

  const current = cribbageCurrent(state);
  const cpuMoves =
    current === 'cpu' ||
    (state.phase === 'discard' && !cribbageView(state, 'cpu').discarded[state.players.indexOf('cpu')]);
  useEffect(() => {
    if (!cpuMoves) return;
    const timer = setTimeout(
      () => play(cribbageCpuMove(cribbageView(state, 'cpu'), level), 'cpu'),
      FLIGHT.durationMs + varyCpuPause(CPU_THINK_MS),
    );
    return () => clearTimeout(timer);
  }, [state, cpuMoves, level]);

  function rematch() {
    const r = round + 1;
    setRound(r);
    setState(cribbage.setup(r % 2 ? ['cpu', 'you'] : ['you', 'cpu'], options));
  }

  return (
    <div className="game-area kb-area cb-area">
      <div className="scoreline">
        <span>
          {t`Won:`} <b>{score.win}</b>
        </span>
        <span>
          {t`Lost:`} <b>{score.loss}</b>
        </span>
        <span>{t`Difficulty: ${ph({ level: tr(LEVELS[level]) })}`}</span>
      </div>
      <CribbageTable view={view} name={name} you="you" onMove={(m) => play(m, 'you')} onBusy={onBusy} local />
      {result && ended && <LocalEnd result={result} name={name} you="you" onRematch={rematch} />}
      <Button className="btn" onClick={onChange}>
        {t`Change options`}
      </Button>
      <p className="hint">{t`Games against the computer don't award leaderboard points.`}</p>
    </div>
  );
}
