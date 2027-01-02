import type { MessageDescriptor } from '@lingui/core';
import { msg, ph, t } from '@lingui/core/macro';
import {
  defaultOptions,
  memory,
  memoryCpuMove,
  memoryRemember,
  memoryView,
  MEMORY_OPTIONS,
  MEMORY_REVEAL_MS,
  type GameOptions,
  type MemoryRecall,
  type MemoryState,
  type PlayerId,
} from '@veroplay/shared';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Choice } from '../../components/ui/Choice';
import type { LocalMode } from '..';
import { varyCpuPause, MEMORY } from '../cpuTiming';
import { SaveScope, useSaved } from '../saveLocal';
import { useMarathon } from '../../marathon/context';
import { SetupButton } from '../../marathon/SetupButton';
import { LocalEnd } from '../../components/EndScreen';
import { useHoldResult } from '../../components/heldResult';
import { useHeld } from '../../components/useEndShown';
import { GameOptionsForm } from '../../components/GameOptionsForm';
import { tr } from '../../i18n';
import { MemoryTable } from './MemoryTable';
import { Button } from '../../components/ui/Button';

/** How likely the computer is to remember each card it sees. */
const DIFFICULTY = {
  easy: 0.25,
  medium: 0.6,
  hard: 0.9,
} as const;
type Difficulty = keyof typeof DIFFICULTY;
const DIFFICULTY_NAMES: Record<Difficulty, MessageDescriptor> = {
  easy: msg`Easy`,
  medium: msg({ message: 'Medium', context: 'feminine' }),
  hard: msg`Hard`,
};
/** Pause of the computer before turning a card. */

export function MemoryLocal({ mode }: { mode: LocalMode }) {
  const [options, setOptions] = useSaved<GameOptions>('options', () => defaultOptions(MEMORY_OPTIONS));
  const [difficulty, setDifficulty] = useSaved<Difficulty>('difficulty', 'medium');
  // In a marathon: standard rules, straight to the game.
  const [playing, setPlaying] = useSaved('playing', !!useMarathon());
  const vsCpu = mode === 'cpu';

  if (!playing) {
    return (
      <div className="game-area">
        <div className="card stack center mem-setup">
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
          <GameOptionsForm defs={MEMORY_OPTIONS} values={options} onChange={setOptions} />
          <Button className="btn primary" onClick={() => setPlaying(true)}>
            {t`Start`}
          </Button>
        </div>
      </div>
    );
  }
  return (
    <SaveScope name="game">
      <MemoryGame vsCpu={vsCpu} options={options} difficulty={difficulty} onChange={() => setPlaying(false)} />
    </SaveScope>
  );
}

interface GameProps {
  vsCpu: boolean;
  options: GameOptions;
  difficulty: Difficulty;
  onChange: () => void;
}

function MemoryGame({ vsCpu, options, difficulty, onChange }: GameProps) {
  const seats = useMarathon()?.seats;
  const ids = vsCpu ? ['you', 'cpu'] : (seats ?? ['p1', 'p2']);
  const names: Record<PlayerId, string> = vsCpu
    ? { you: t`You`, cpu: 'CPU' }
    : { p1: t`Player ${ph({ n: 1 })}`, p2: t`Player ${ph({ n: 2 })}` };

  const [round, setRound] = useSaved('round', 0);
  const [state, setState] = useSaved<MemoryState>('state', () => memory.setup(ids, options));
  const [score, setScore] = useSaved<Record<string, number>>('score', {});
  const view = useMemo(() => memoryView(state), [state]);
  const result = memory.result(state);
  const current = memory.currentPlayer(state);
  // What the computer remembers of the cards it has seen.
  const recall = useRef<MemoryRecall>(new Map());
  // The end screen waits for the last pair to be shown.
  const [endShown, setEndShown] = useState(false);
  const over = result !== null;
  useEffect(() => {
    setEndShown(false);
    if (!over) return;
    const timer = setTimeout(() => setEndShown(true), MEMORY_REVEAL_MS);
    return () => clearTimeout(timer);
  }, [over]);
  // The score waits too: it would give the result away.
  const shownScore = useHeld(score, over && !endShown);
  useHoldResult(over && !endShown);

  useEffect(() => {
    recall.current = memoryRemember(recall.current, view, DIFFICULTY[difficulty]);
  }, [view, difficulty]);

  function advance(next: MemoryState) {
    setState(next);
    const r = memory.result(next);
    if (r) {
      const key = r.winners[0] ?? 'draw';
      setScore((s) => ({ ...s, [key]: (s[key] ?? 0) + 1 }));
    }
  }

  function play(cell: number) {
    if (!current || (vsCpu && current === 'cpu')) return;
    const check = memory.checkMove(state, { cell }, current);
    if (check.ok) advance(memory.applyMove(state, check.move, current));
  }

  // The computer waits for the last attempt to be shown, then turns its cards one by one.
  useEffect(() => {
    if (!vsCpu || current !== 'cpu') return;
    const wait = (state.flipped.length === 0 && state.last ? MEMORY_REVEAL_MS : 0) + varyCpuPause(MEMORY.cpuFlipMs);
    const timer = setTimeout(
      () => advance(memory.applyMove(state, { cell: memoryCpuMove(view, recall.current) }, 'cpu')),
      wait,
    );
    return () => clearTimeout(timer);
  }, [state, current, vsCpu]);

  // Time limits.
  useEffect(() => {
    const at = memory.deadline!(state);
    if (at === null) return;
    const timer = setTimeout(() => advance(memory.expire!(state, Date.now())), Math.max(0, at - Date.now()));
    return () => clearTimeout(timer);
  }, [state]);

  function rematch() {
    const r = round + 1;
    setRound(r);
    recall.current = new Map();
    // Who starts alternates.
    setState(memory.setup(r % 2 ? [...ids].reverse() : ids, options));
  }

  return (
    <div className="game-area">
      <MemoryTable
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
                {names[id]}: <b>{shownScore[id] ?? 0}</b>
              </span>
            ))}
            <span>
              {t`Draws`}: <b>{shownScore.draw ?? 0}</b>
            </span>
          </div>
        }
      />
      {result && endShown && (
        <LocalEnd result={result} name={(id) => names[id]} you={vsCpu ? 'you' : undefined} onRematch={rematch} />
      )}
      <SetupButton onClick={onChange}>{t`Change options`}</SetupButton>
      {vsCpu && <p className="hint">{t`Games against the computer don't award leaderboard points.`}</p>}
    </div>
  );
}
