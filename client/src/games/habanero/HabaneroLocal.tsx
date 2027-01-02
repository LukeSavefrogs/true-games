import type { MessageDescriptor } from '@lingui/core';
import { t, ph, msg } from '@lingui/core/macro';
import {
  defaultOptions,
  habanero,
  habaneroCpuDiscard,
  habaneroCpuMove,
  habaneroCpuSpit,
  habaneroWaitingFor,
  habaneroView,
  HABANERO_OPTIONS,
  type GameOptions,
  type HabaneroLevel,
  type HabaneroMove,
  type HabaneroState,
  type PlayerId,
  randomItem,
} from '@veroplay/shared';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Choice } from '../../components/ui/Choice';
import { FLIGHT, HABANERO } from '../../components/cards/timing';
import { CPU_THINK_MS, varyCpuPause } from '../cpuTiming';
import { SaveScope, useCountOnce, useSaved } from '../saveLocal';
import type { LocalMode } from '..';
import { useFreeTableHere } from '../../net/localPlay';
import { LocalEnd } from '../../components/EndScreen';
import { useHoldResult } from '../../components/heldResult';
import { useHeld } from '../../components/useEndShown';
import { GameOptionsForm } from '../../components/GameOptionsForm';
import { tr } from '../../i18n';
import { HabaneroTable } from './HabaneroTable';
import { Button } from '../../components/ui/Button';
import './habanero.css';

const LEVELS: Record<HabaneroLevel, MessageDescriptor> = {
  easy: msg`Easy`,
  medium: msg`Medium`,
  hard: msg`Hard`,
};

/** Training against 1–5 computer players: no points awarded. */
export function HabaneroLocal(_: { mode: LocalMode }) {
  const [options, setOptions] = useSaved<GameOptions>('options', () => defaultOptions(HABANERO_OPTIONS));
  const [level, setLevel] = useSaved<HabaneroLevel>('level', 'medium');
  const [count, setCount] = useSaved<number | null>('count', null);

  if (count === null) {
    return (
      <div className="game-area hb-area">
        <div className="card stack center">
          <h2>{t`Practice against the computer`}</h2>
          <GameOptionsForm defs={HABANERO_OPTIONS} values={options} onChange={setOptions} />
          <h3>{t`Difficulty`}</h3>
          <Choice
            label={t`Difficulty`}
            options={(Object.keys(LEVELS) as HabaneroLevel[]).map((l) => ({ value: l, label: tr(LEVELS[l]) }))}
            value={level}
            onChange={setLevel}
          />
          <h3>{t`How many opponents?`}</h3>
          <div className="row">
            {[1, 2, 3, 4, 5].map((n) => (
              <Button key={n} className="btn" style={{ minWidth: 48 }} onClick={() => setCount(n)}>
                {n === 1 ? t`1 vs 1` : n}
              </Button>
            ))}
          </div>
          <p className="hint">
            {t`Play your cards, then draw: whoever draws a Habanero without a Glass of Milk is out. The last one left in the game wins.`}
          </p>
        </div>
      </div>
    );
  }

  const ids = ['you', ...Array.from({ length: count }, (_, i) => `cpu${i + 1}`)];
  return (
    <SaveScope key={ids.join()} name="game">
      <HabaneroCpuGame ids={ids} level={level} options={options} />
    </SaveScope>
  );
}

interface GameProps {
  ids: PlayerId[];
  level: HabaneroLevel;
  options: GameOptions;
}

const isCpu = (id: PlayerId) => id.startsWith('cpu');
const between = ([a, b]: readonly [number, number]) => a + Math.random() * (b - a);

function HabaneroCpuGame({ ids, level, options }: GameProps) {
  useFreeTableHere();
  // Leaving the page now loses the game: LocalPage asks first.
  const [state, setState] = useSaved<HabaneroState>('state', () => habanero.setup(ids, options));
  const [score, setScore] = useSaved('score', { win: 0, loss: 0 });
  const view = useMemo(() => habaneroView(state, 'you'), [state]);
  const result = habanero.result(state);
  const current = habanero.currentPlayer(state);

  const name = (id: PlayerId) => {
    if (id === 'you') return t`You`;
    return ids.length > 2 ? t`CPU ${ph({ n: id.slice(3) })}` : t`CPU`;
  };

  function play(move: HabaneroMove, player: PlayerId) {
    setState((s) => {
      const check = habanero.checkMove(s, move, player);
      return check.ok ? habanero.applyMove(s, check.move, player) : s;
    });
  }

  // Wins and losses, once per game.
  useCountOnce(!!result, () =>
    setScore((s) => (result!.winners.includes('you') ? { ...s, win: s.win + 1 } : { ...s, loss: s.loss + 1 })),
  );

  // The end screen waits for the last Habanero drawn to be shown.
  const [ended, setEnded] = useState(false);
  useEffect(() => {
    setEnded(false);
    if (!result) return;
    const timer = setTimeout(() => setEnded(true), HABANERO.shoutMs);
    return () => clearTimeout(timer);
  }, [!!result]);
  // The score waits too: it would give the result away.
  const shownScore = useHeld(score, !!result && !ended);
  useHoldResult(!!result && !ended);

  // Time limits: the time to answer with a Spit, and the move timer.
  useEffect(() => {
    const at = habanero.deadline!(state);
    if (at === null) return;
    const wait = at - Date.now();
    const timer = setTimeout(() => setState((s) => habanero.expire!(s, Math.max(Date.now(), at))), Math.max(0, wait));
    return () => clearTimeout(timer);
  }, [state]);

  // CPU turn.
  useEffect(() => {
    if (!current || !isCpu(current)) return;
    const timer = setTimeout(
      () => play(habaneroCpuMove(state, current, level), current),
      FLIGHT.durationMs + varyCpuPause(CPU_THINK_MS),
    );
    return () => clearTimeout(timer);
  }, [state, current, level]);

  // Everyone answers a card (or a Spit): the CPUs with a Spit or a pass,
  // decided once per card or Spit; you pass by yourself when you have no Spit.
  // Answer times are fixed once too, so another player's pass doesn't push them back.
  const answers = useRef<{ key: string; spit: PlayerId | null; at: Partial<Record<PlayerId, number>> }>({
    key: '',
    spit: null,
    at: {},
  });
  useEffect(() => {
    const waiting = habaneroWaitingFor(state).map((i) => state.players[i]);
    if (!state.pending || !waiting.length) return;
    const key = `${state.pending.card.id}-${state.pending.spit.length}`;
    if (answers.current.key !== key) {
      const wanting = waiting.filter((id) => isCpu(id) && habaneroCpuSpit(state, id, level));
      answers.current = { key, spit: wanting.length ? randomItem(wanting) : null, at: {} };
    }
    const { at } = answers.current;
    const timers = waiting.flatMap((id) => {
      const hasSpit = state.hands[state.players.indexOf(id)].some((c) => c.kind === 'spit');
      if (!isCpu(id) && hasSpit) return [];
      const spit = id === answers.current.spit ? habaneroCpuSpit(state, id, level, true) : null;
      const range = spit ? HABANERO.cpuSpitMs[level] : isCpu(id) ? HABANERO.cpuPassMs : null;
      at[id] ??= Date.now() + (range ? between(range) : HABANERO.autoPassMs);
      // Just after a Spit no answer is taken for a moment.
      const wait = Math.max(at[id], state.pending?.lockedUntil ?? 0) - Date.now();
      return [setTimeout(() => play(spit ?? { type: 'pass' }, id), Math.max(0, wait))];
    });
    return () => timers.forEach(clearTimeout);
  }, [state.seq, level]);

  // Garlic Clove: every CPU throws a card away, each at its own time
  // (fixed once, so another player's discard doesn't push it back).
  const discards = useRef<Partial<Record<PlayerId, number>>>({});
  useEffect(() => {
    if (state.phase !== 'discard') {
      discards.current = {};
      return;
    }
    const at = discards.current;
    const timers = state.discarding!.flatMap((i) => {
      const id = state.players[i];
      const move = isCpu(id) ? habaneroCpuDiscard(state, id, level) : null;
      if (!move) return [];
      at[id] ??= Date.now() + FLIGHT.durationMs + between(HABANERO.cpuPassMs);
      return [setTimeout(() => play(move, id), Math.max(0, at[id] - Date.now()))];
    });
    return () => timers.forEach(clearTimeout);
  }, [state.seq, level]);

  function rematch() {
    setState(habanero.setup(ids, options));
  }

  return (
    <div className="game-area hb-area">
      <HabaneroTable
        view={view}
        name={name}
        canAct
        autoPass
        you="you"
        onMove={(m) => play(m, 'you')}
        tick={state}
        info={
          <>
            {t`Won:`} <b>{shownScore.win}</b> · {t`Lost:`} <b>{shownScore.loss}</b> ·{' '}
            {t`Difficulty: ${ph({ level: tr(LEVELS[level]) })}`}
          </>
        }
      />
      {result && ended && <LocalEnd result={result} name={name} you="you" onRematch={rematch} />}
      <p className="hint">{t`Games against the computer don't award leaderboard points.`}</p>
    </div>
  );
}
