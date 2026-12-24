import type { MessageDescriptor } from '@lingui/core';
import { msg, ph, t } from '@lingui/core/macro';
import {
  defaultOptions,
  line4,
  line4CpuMove,
  LINE4_OPTIONS,
  line4View,
  type GameOptions,
  type Line4State,
  type PlayerId,
} from '@veroplay/shared';
import { useEffect, useMemo } from 'react';
import { Choice } from '../../components/ui/Choice';
import type { LocalMode } from '..';
import { varyCpuPause, LINE4 } from '../cpuTiming';
import { SaveScope, useSaved } from '../saveLocal';
import { useMarathon } from '../../marathon/context';
import { SetupButton } from '../../marathon/SetupButton';
import { LocalEnd } from '../../components/EndScreen';
import { GameOptionsForm } from '../../components/GameOptionsForm';
import { tr } from '../../i18n';
import { Line4Table } from './Line4Table';
import { Button } from '../../components/ui/Button';

/** How far the computer looks ahead, and how often it plays at random. */
const DIFFICULTY = {
  easy: { depth: 2, mistakes: 0.3 },
  medium: { depth: 4, mistakes: 0.05 },
  hard: { depth: 6, mistakes: 0 },
} as const;
type Difficulty = keyof typeof DIFFICULTY;
const DIFFICULTY_NAMES: Record<Difficulty, MessageDescriptor> = {
  easy: msg`Easy`,
  medium: msg({ message: 'Medium', context: 'feminine' }),
  hard: msg`Hard`,
};

export function Line4Local({ mode }: { mode: LocalMode }) {
  const [options, setOptions] = useSaved<GameOptions>('options', () => defaultOptions(LINE4_OPTIONS));
  const [difficulty, setDifficulty] = useSaved<Difficulty>('difficulty', 'medium');
  // In a marathon: standard rules, straight to the game.
  const [playing, setPlaying] = useSaved('playing', !!useMarathon());
  const vsCpu = mode === 'cpu';

  if (!playing) {
    return (
      <div className="game-area">
        <div className="card stack center l4-setup">
          <h2>{vsCpu ? t`Practice against the computer` : t`Two players on the same device`}</h2>
          {vsCpu && (
            <Choice
              label={t`Difficulty`}
              options={(Object.keys(DIFFICULTY) as Difficulty[]).map((d) => ({
                value: d,
                label: tr(DIFFICULTY_NAMES[d]),
              }))}
              value={difficulty}
              onChange={setDifficulty}
            />
          )}
          <GameOptionsForm defs={LINE4_OPTIONS} values={options} onChange={setOptions} />
          <Button className="btn primary" onClick={() => setPlaying(true)}>
            {t`Start`}
          </Button>
        </div>
      </div>
    );
  }
  return (
    <SaveScope name="game">
      <Line4Game vsCpu={vsCpu} options={options} difficulty={difficulty} onChange={() => setPlaying(false)} />
    </SaveScope>
  );
}

interface GameProps {
  vsCpu: boolean;
  options: GameOptions;
  difficulty: Difficulty;
  onChange: () => void;
}

function Line4Game({ vsCpu, options, difficulty, onChange }: GameProps) {
  const seats = useMarathon()?.seats;
  const ids = vsCpu ? ['you', 'cpu'] : (seats ?? ['p1', 'p2']);
  const names: Record<PlayerId, string> = vsCpu
    ? { you: t`You`, cpu: 'CPU' }
    : { p1: t`Player ${ph({ n: 1 })}`, p2: t`Player ${ph({ n: 2 })}` };

  const [round, setRound] = useSaved('round', 0);
  const [state, setState] = useSaved<Line4State>('state', () => line4.setup(ids, options));
  const [score, setScore] = useSaved<Record<string, number>>('score', {});
  const view = useMemo(() => line4View(state), [state]);
  const result = line4.result(state);
  const current = line4.currentPlayer(state);

  function advance(next: Line4State) {
    setState(next);
    const r = line4.result(next);
    if (r) {
      const key = r.winners[0] ?? 'draw';
      setScore((s) => ({ ...s, [key]: (s[key] ?? 0) + 1 }));
    }
  }

  function play(col: number) {
    if (!current || (vsCpu && current === 'cpu')) return;
    const check = line4.checkMove(state, { col }, current);
    if (check.ok) advance(line4.applyMove(state, check.move, current));
  }

  // The computer thinks after a short pause, so its disc can be seen falling.
  useEffect(() => {
    if (!vsCpu || current !== 'cpu') return;
    const timer = setTimeout(() => {
      const { depth, mistakes } = DIFFICULTY[difficulty];
      advance(line4.applyMove(state, { col: line4CpuMove(state, depth, mistakes) }, 'cpu'));
    }, varyCpuPause(LINE4.cpuMoveMs));
    return () => clearTimeout(timer);
  }, [state, current, vsCpu, difficulty]);

  // Time limits.
  useEffect(() => {
    const at = line4.deadline!(state);
    if (at === null) return;
    const timer = setTimeout(() => advance(line4.expire!(state, Date.now())), Math.max(0, at - Date.now()));
    return () => clearTimeout(timer);
  }, [state]);

  function rematch() {
    const r = round + 1;
    setRound(r);
    // Who starts alternates.
    setState(line4.setup(r % 2 ? [...ids].reverse() : ids, options));
  }

  return (
    <div className="game-area">
      <Line4Table
        view={view}
        name={(id) => names[id]}
        you={vsCpu ? 'you' : undefined}
        canPlay={!result && !(vsCpu && current === 'cpu')}
        onPlay={play}
        tick={state}
        extra={
          <div className="scoreline">
            {ids.map((id) => (
              <span key={id}>
                {names[id]}: <b>{score[id] ?? 0}</b>
              </span>
            ))}
            <span>
              {t`Draws`}: <b>{score.draw ?? 0}</b>
            </span>
          </div>
        }
      />
      {result && (
        <LocalEnd
          result={result}
          name={(id) => names[id]}
          you={vsCpu ? 'you' : undefined}
          onRematch={rematch}
          detail={state.timedOut ? t`Time's up` : undefined}
        />
      )}
      <SetupButton onClick={onChange}>{t`Change options`}</SetupButton>
      {vsCpu && <p className="hint">{t`Games against the computer don't award leaderboard points.`}</p>}
    </div>
  );
}
