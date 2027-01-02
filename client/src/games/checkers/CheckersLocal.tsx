import type { MessageDescriptor } from '@lingui/core';
import { msg, ph, t } from '@lingui/core/macro';
import {
  checkers,
  checkersCpuAcceptsDraw,
  checkersCpuMove,
  CHECKERS_OPTIONS,
  checkersView,
  defaultOptions,
  type CheckersSide,
  type CheckersState,
  type GameOptions,
  type PlayerId,
} from '@veroplay/shared';
import { useEffect, useMemo } from 'react';
import { Choice } from '../../components/ui/Choice';
import type { LocalMode } from '..';
import { CPU_DRAW_ANSWER_MS, CPU_THINK_MS, varyCpuPause } from '../cpuTiming';
import { SaveScope, useSaved } from '../saveLocal';
import { LocalEnd } from '../../components/EndScreen';
import { useEndShown, useHeld } from '../../components/useEndShown';
import { GameOptionsForm } from '../../components/GameOptionsForm';
import { tr } from '../../i18n';
import { useMarathon } from '../../marathon/context';
import { SetupButton } from '../../marathon/SetupButton';
import { CheckersTable, type DrawAnswer } from './CheckersTable';
import { checkersReplayMs } from './CheckersBoard';
import { Button } from '../../components/ui/Button';

/** How far the computer looks ahead, and how often it plays at random. */
const DIFFICULTY = {
  easy: { depth: 2, mistakes: 0.25 },
  medium: { depth: 4, mistakes: 0.05 },
  hard: { depth: 7, mistakes: 0 },
} as const;
type Difficulty = keyof typeof DIFFICULTY;
const DIFFICULTY_NAMES: Record<Difficulty, MessageDescriptor> = {
  easy: msg`Easy`,
  medium: msg({ message: 'Medium', context: 'feminine' }),
  hard: msg`Hard`,
};

export function CheckersLocal({ mode }: { mode: LocalMode }) {
  const [options, setOptions] = useSaved<GameOptions>('options', () => defaultOptions(CHECKERS_OPTIONS));
  const [difficulty, setDifficulty] = useSaved<Difficulty>('difficulty', 'medium');
  // In a marathon: standard rules, straight to the game.
  const [playing, setPlaying] = useSaved('playing', !!useMarathon());
  const vsCpu = mode === 'cpu';

  if (!playing) {
    return (
      <div className="game-area">
        <div className="card stack center checkers-setup">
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
          <GameOptionsForm defs={CHECKERS_OPTIONS} values={options} onChange={setOptions} />
          <Button className="btn primary" onClick={() => setPlaying(true)}>
            {t`Start`}
          </Button>
        </div>
      </div>
    );
  }
  return (
    <SaveScope name="game">
      <CheckersGame vsCpu={vsCpu} options={options} difficulty={difficulty} onChange={() => setPlaying(false)} />
    </SaveScope>
  );
}

interface GameProps {
  vsCpu: boolean;
  options: GameOptions;
  difficulty: Difficulty;
  onChange: () => void;
}

function CheckersGame({ vsCpu, options, difficulty, onChange }: GameProps) {
  const seats = useMarathon()?.seats;
  const ids = vsCpu ? ['you', 'cpu'] : (seats ?? ['p1', 'p2']);
  const names: Record<PlayerId, string> = vsCpu
    ? { you: t`You`, cpu: 'CPU' }
    : { p1: t`Player ${ph({ n: 1 })}`, p2: t`Player ${ph({ n: 2 })}` };

  const [round, setRound] = useSaved('round', 0);
  const [state, setState] = useSaved<CheckersState>('state', () => checkers.setup(ids, options));
  const [score, setScore] = useSaved<Record<string, number>>('score', {});
  const view = useMemo(() => checkersView(state), [state]);
  const result = checkers.result(state);
  const { shown: ended, onBusy } = useEndShown(result !== null);
  // The score waits too: it would give the result away.
  const shownScore = useHeld(score, result !== null && !ended);
  const current = checkers.currentPlayer(state);
  const cpuSide = state.players.indexOf('cpu') as CheckersSide | -1;

  function advance(next: CheckersState) {
    setState(next);
    const r = checkers.result(next);
    if (r) {
      const key = r.winners[0] ?? 'draw';
      setScore((s) => ({ ...s, [key]: (s[key] ?? 0) + 1 }));
    }
  }

  function play(path: number[]) {
    if (!current || (vsCpu && current === 'cpu')) return;
    const check = checkers.checkMove(state, { path }, current);
    if (check.ok) advance(checkers.applyMove(state, check.move, current));
  }

  function draw(answer: DrawAnswer, side: CheckersSide) {
    const player = state.players[side];
    const check = checkers.checkMove(state, { draw: answer }, player);
    if (check.ok) advance(checkers.applyMove(state, check.move, player));
  }

  function resign(side: CheckersSide) {
    if (!result) advance(checkers.applyMove(state, { resign: true }, state.players[side]));
  }

  // The computer thinks after a short pause, once the last move has been replayed.
  useEffect(() => {
    if (!vsCpu || current !== 'cpu') return;
    const timer = setTimeout(() => {
      const { depth, mistakes } = DIFFICULTY[difficulty];
      advance(checkers.applyMove(state, { path: checkersCpuMove(state, depth, mistakes) }, 'cpu'));
    }, checkersReplayMs(state.last) + varyCpuPause(CPU_THINK_MS));
    return () => clearTimeout(timer);
  }, [state, current, vsCpu, difficulty]);

  // The computer answers a draw offer after a moment: yes if it isn't ahead.
  useEffect(() => {
    if (!vsCpu || cpuSide < 0 || state.drawOffer === null || state.drawOffer === cpuSide || result) return;
    const timer = setTimeout(() => {
      const answer = checkersCpuAcceptsDraw(state, cpuSide as CheckersSide) ? 'accept' : 'decline';
      advance(checkers.applyMove(state, { draw: answer }, 'cpu'));
    }, varyCpuPause(CPU_DRAW_ANSWER_MS));
    return () => clearTimeout(timer);
  }, [state, vsCpu, cpuSide, result]);

  // Time limits.
  useEffect(() => {
    const at = checkers.deadline!(state);
    if (at === null) return;
    const timer = setTimeout(() => advance(checkers.expire!(state, Date.now())), Math.max(0, at - Date.now()));
    return () => clearTimeout(timer);
  }, [state]);

  function rematch() {
    const r = round + 1;
    setRound(r);
    // The colors swap: white starts.
    setState(checkers.setup(r % 2 ? [...ids].reverse() : ids, options));
  }

  return (
    <div className="game-area">
      <CheckersTable
        view={view}
        name={(id) => names[id]}
        you={vsCpu ? 'you' : undefined}
        canPlay={!result && !(vsCpu && current === 'cpu')}
        onPlay={play}
        onDraw={draw}
        onResign={resign}
        cpu={vsCpu ? 'cpu' : undefined}
        tick={state}
        onBusy={onBusy}
        extra={
          <div className="scoreline">
            {ids.map((id) => (
              <span key={id}>
                {names[id]}: <b>{shownScore[id] ?? 0}</b>
              </span>
            ))}
            <span>
              {t`Draws`}: <b>{shownScore.draw ?? 0}</b>
            </span>
          </div>
        }
      />
      {result && ended && (
        <LocalEnd result={result} name={(id) => names[id]} you={vsCpu ? 'you' : undefined} onRematch={rematch} />
      )}
      <SetupButton onClick={onChange}>{t`Change options`}</SetupButton>
      {vsCpu && <p className="hint">{t`Games against the computer don't award leaderboard points.`}</p>}
    </div>
  );
}
