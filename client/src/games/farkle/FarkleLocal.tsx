import type { MessageDescriptor } from '@lingui/core';
import { msg, ph, t } from '@lingui/core/macro';
import {
  defaultOptions,
  farkle,
  farkleCpuMove,
  FARKLE_OPTIONS,
  farkleView,
  type FarkleLevel,
  type FarkleMove,
  type FarkleState,
  type GameOptions,
  type PlayerId,
} from '@veroplay/shared';
import { useEffect, useMemo } from 'react';
import { Choice } from '../../components/ui/Choice';
import type { LocalMode } from '..';
import { CPU_ROLL_MS, CPU_THINK_MS, varyCpuPause } from '../cpuTiming';
import { DICE_ROLL_MS } from '../../components/dice';
import { SaveScope, useSaved } from '../saveLocal';
import { LocalEnd } from '../../components/EndScreen';
import { useEndShown, useHeld } from '../../components/useEndShown';
import { useMarathon } from '../../marathon/context';
import { SetupButton } from '../../marathon/SetupButton';
import { GameOptionsForm } from '../../components/GameOptionsForm';
import { tr } from '../../i18n';
import { FarkleTable } from './FarkleTable';
import { Button } from '../../components/ui/Button';
import './farkle.css';

const LEVEL_NAMES: Record<FarkleLevel, MessageDescriptor> = {
  easy: msg`Easy`,
  medium: msg({ message: 'Medium', context: 'feminine' }),
  hard: msg`Hard`,
};

export function FarkleLocal({ mode }: { mode: LocalMode }) {
  const vsCpu = mode === 'cpu';
  const [options, setOptions] = useSaved<GameOptions>('options', () => defaultOptions(FARKLE_OPTIONS));
  const [level, setLevel] = useSaved<FarkleLevel>('level', 'medium');
  const [players, setPlayers] = useSaved<2 | 3 | 4>('players', 2);
  // In a marathon: two players and standard rules, straight to the game.
  const marathon = useMarathon();
  const [playing, setPlaying] = useSaved('playing', !!marathon);

  if (!playing) {
    return (
      <div className="game-area">
        <div className="card stack center">
          <h2>{vsCpu ? t`Practice against the computer` : t`Game on the same device`}</h2>
          <Choice
            label={t`Players`}
            options={([2, 3, 4] as const).map((n) => ({
              value: n,
              label: (
                <>
                  {vsCpu
                    ? n === 2
                      ? t`1 vs 1`
                      : t`You and ${ph({ cpus: n - 1 })} computers`
                    : t`${ph({ n })} players`}
                </>
              ),
            }))}
            value={players}
            onChange={setPlayers}
          />
          {vsCpu && (
            <Choice
              label={t`Difficulty`}
              options={(Object.keys(LEVEL_NAMES) as FarkleLevel[]).map((d) => ({
                value: d,
                label: tr(LEVEL_NAMES[d]),
              }))}
              value={level}
              onChange={setLevel}
            />
          )}
          <GameOptionsForm defs={FARKLE_OPTIONS} values={options} onChange={setOptions} />
          <Button className="btn primary" onClick={() => setPlaying(true)}>
            {t`Start`}
          </Button>
        </div>
      </div>
    );
  }
  const ids = vsCpu
    ? ['you', ...Array.from({ length: players - 1 }, (_, i) => `cpu${i + 1}`)]
    : (marathon?.seats ?? Array.from({ length: players }, (_, i) => `p${i + 1}`));
  return (
    <SaveScope key={ids.join()} name="game">
      <FarkleGame ids={ids} vsCpu={vsCpu} level={level} options={options} onChange={() => setPlaying(false)} />
    </SaveScope>
  );
}

interface GameProps {
  ids: PlayerId[];
  vsCpu: boolean;
  level: FarkleLevel;
  options: GameOptions;
  onChange: () => void;
}

function FarkleGame({ ids, vsCpu, level, options, onChange }: GameProps) {
  const isCpu = (id: PlayerId) => id.startsWith('cpu');
  const name = (id: PlayerId) => {
    if (id === 'you') return t`You`;
    if (isCpu(id)) return ids.length > 2 ? `CPU ${id.slice(3)}` : 'CPU';
    return t`Player ${ph({ n: id.slice(1) })}`;
  };

  const [round, setRound] = useSaved('round', 0);
  const [state, setState] = useSaved<FarkleState>('state', () => farkle.setup(ids, options));
  const [score, setScore] = useSaved<Record<string, number>>('score', {});
  const view = useMemo(() => farkleView(state), [state]);
  const result = farkle.result(state);
  const current = farkle.currentPlayer(state);
  const { shown: ended, onBusy } = useEndShown(result !== null);
  // The score waits too: it would give the result away.
  const shownScore = useHeld(score, result !== null && !ended);

  function advance(next: FarkleState) {
    setState(next);
    const r = farkle.result(next);
    if (r) {
      const keys = r.winners.length ? r.winners : ['draw'];
      setScore((s) => ({ ...s, ...Object.fromEntries(keys.map((k) => [k, (s[k] ?? 0) + 1])) }));
    }
  }

  function play(move: FarkleMove) {
    if (!current || (vsCpu && isCpu(current))) return;
    const check = farkle.checkMove(state, move, current);
    if (check.ok) advance(farkle.applyMove(state, check.move, current));
  }

  useEffect(() => {
    if (!vsCpu || !current || !isCpu(current)) return;
    const timer = setTimeout(
      () => advance(farkle.applyMove(state, farkleCpuMove(state, level), current)),
      state.phase === 'roll' ? varyCpuPause(CPU_ROLL_MS) : DICE_ROLL_MS + varyCpuPause(CPU_THINK_MS),
    );
    return () => clearTimeout(timer);
  }, [state, current, vsCpu, level]);

  // Time limits.
  useEffect(() => {
    const at = farkle.deadline!(state);
    if (at === null) return;
    const timer = setTimeout(() => advance(farkle.expire!(state, Date.now())), Math.max(0, at - Date.now()));
    return () => clearTimeout(timer);
  }, [state]);

  function rematch() {
    const r = round + 1;
    setRound(r);
    // Who starts goes round the table.
    setState(farkle.setup([...ids.slice(r % ids.length), ...ids.slice(0, r % ids.length)], options));
  }

  return (
    <div className="game-area">
      <FarkleTable
        view={view}
        name={name}
        you={vsCpu ? 'you' : undefined}
        controls={(id) => !isCpu(id)}
        onMove={play}
        onBusy={onBusy}
        tick={state}
        extra={
          round > 0 || Object.keys(shownScore).length > 0 ? (
            <div className="scoreline">
              {ids.map((id) => (
                <span key={id}>
                  {name(id)}: <b>{shownScore[id] ?? 0}</b>
                </span>
              ))}
            </div>
          ) : undefined
        }
      />
      {result && ended && <LocalEnd result={result} name={name} you={vsCpu ? 'you' : undefined} onRematch={rematch} />}
      <SetupButton onClick={onChange}>{t`Change options`}</SetupButton>
      {vsCpu && <p className="hint">{t`Games against the computer don't award leaderboard points.`}</p>}
    </div>
  );
}
