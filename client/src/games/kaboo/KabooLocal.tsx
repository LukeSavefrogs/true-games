import type { MessageDescriptor } from '@lingui/core';
import { t, ph, msg } from '@lingui/core/macro';
import {
  defaultOptions,
  kaboo,
  KABOO_OPTIONS,
  kabooCpuLook,
  kabooCpuMove,
  kabooCpuSnap,
  kabooView,
  type GameOptions,
  type KabooLevel,
  type KabooMove,
  type KabooState,
  type PlayerId,
  randomItem,
} from '@veroplay/shared';
import { useEffect, useMemo } from 'react';
import { Choice } from '../../components/ui/Choice';
import { KABOO } from '../../components/cards/timing';
import type { LocalMode } from '..';
import { CPU_THINK_MS, varyCpuPause } from '../cpuTiming';
import { SaveScope, useCountOnce, useSaved } from '../saveLocal';
import { LocalEnd } from '../../components/EndScreen';
import { GamesWon } from '../../components/GamesWon';
import { GameOptionsForm } from '../../components/GameOptionsForm';
import { tr } from '../../i18n';
import { KabooTable } from './KabooTable';
import { SetupButton } from '../../marathon/SetupButton';
import { Button } from '../../components/ui/Button';

const LEVELS: Record<KabooLevel, MessageDescriptor> = {
  easy: msg`Easy`,
  medium: msg`Medium`,
  hard: msg`Hard`,
};

/** Training against 1–3 computer players: no points awarded. */
export function KabooLocal(_: { mode: LocalMode }) {
  const [options, setOptions] = useSaved<GameOptions>('options', () => defaultOptions(KABOO_OPTIONS));
  const [level, setLevel] = useSaved<KabooLevel>('level', 'medium');
  const [count, setCount] = useSaved<number | null>('count', null);

  if (count === null) {
    return (
      <div className="game-area kb-area">
        <div className="card stack center">
          <h2>{t`Practice against the computer`}</h2>
          <GameOptionsForm defs={KABOO_OPTIONS} values={options} onChange={setOptions} />
          <h3>{t`Difficulty`}</h3>
          <Choice
            label={t`Difficulty`}
            options={(Object.keys(LEVELS) as KabooLevel[]).map((l) => ({ value: l, label: tr(LEVELS[l]) }))}
            value={level}
            onChange={setLevel}
          />
          <h3>{t`How many opponents?`}</h3>
          <div className="row">
            {[1, 2, 3].map((n) => (
              <Button key={n} className="btn" style={{ minWidth: 48 }} onClick={() => setCount(n)}>
                {n === 1 ? t`1 vs 1` : n}
              </Button>
            ))}
          </div>
          <p className="hint">
            {t`You have 4 face-down cards: look at 2 at the start and remember them. Swap high cards for low ones and call “Change!” when you think you have the lowest total.`}
          </p>
        </div>
      </div>
    );
  }

  const ids = ['you', ...Array.from({ length: count }, (_, i) => `cpu${i + 1}`)];
  return (
    <SaveScope key={ids.join()} name="game">
      <KabooCpuGame ids={ids} level={level} options={options} onChange={() => setCount(null)} />
    </SaveScope>
  );
}

interface GameProps {
  ids: PlayerId[];
  level: KabooLevel;
  options: GameOptions;
  onChange: () => void;
}

const isCpu = (id: PlayerId) => id.startsWith('cpu');

function KabooCpuGame({ ids, level, options, onChange }: GameProps) {
  // Leaving the page now loses the game: LocalPage asks first.
  const [state, setState] = useSaved<KabooState>('state', () => kaboo.setup(ids, options));
  const [round, setRound] = useSaved('round', 0);
  const [score, setScore] = useSaved('score', { win: 0, loss: 0 });
  const view = useMemo(() => kabooView(state, 'you'), [state]);
  const result = kaboo.result(state);
  const current = kaboo.currentPlayer(state);

  const name = (id: PlayerId) => {
    if (id === 'you') return t`You`;
    return ids.length > 2 ? t`CPU ${ph({ n: id.slice(3) })}` : t`CPU`;
  };

  function play(move: KabooMove, player: PlayerId) {
    setState((s) => {
      const check = kaboo.checkMove(s, move, player);
      return check.ok ? kaboo.applyMove(s, check.move, player) : s;
    });
  }

  // Wins and losses, once per game.
  useCountOnce(!!result, () =>
    setScore((s) => (result!.winners.includes('you') ? { ...s, win: s.win + 1 } : { ...s, loss: s.loss + 1 })),
  );

  // Time limits: end of the peek, of a move, of the pause on the scores.
  useEffect(() => {
    const at = kaboo.deadline!(state);
    if (at === null) return;
    const timer = setTimeout(() => setState((s) => kaboo.expire!(s, Date.now())), Math.max(0, at - Date.now()));
    return () => clearTimeout(timer);
  }, [state]);

  // The CPUs look at their cards when the hand starts.
  useEffect(() => {
    const cpu = state.players.find((id) => isCpu(id) && kabooCpuLook(state, id));
    if (!cpu) return;
    const timer = setTimeout(() => play(kabooCpuLook(state, cpu)!, cpu), KABOO.cpuPeekStartMs);
    return () => clearTimeout(timer);
  }, [state]);

  // CPU turn.
  useEffect(() => {
    if (!current || !isCpu(current)) return;
    // The first move of a turn waits for the previous turn's cards to settle.
    const start = state.drawn === null && state.power === null;
    const timer = setTimeout(
      () => play(kabooCpuMove(state, current, level), current),
      start ? KABOO.turnGapMs : KABOO.flightMs + varyCpuPause(CPU_THINK_MS),
    );
    return () => clearTimeout(timer);
  }, [state, current, level]);

  // Quick discards of the CPUs.
  useEffect(() => {
    if (!state.snapOpen) return;
    const snaps = state.players.filter(isCpu).flatMap((id) => {
      const move = kabooCpuSnap(state, id, level);
      return move ? [{ id, move }] : [];
    });
    if (!snaps.length) return;
    const { id, move } = randomItem(snaps);
    const timer = setTimeout(() => play(move, id), KABOO.cpuQuickDiscardMs[level]);
    return () => clearTimeout(timer);
  }, [state, level]);

  function rematch() {
    const r = round + 1;
    setRound(r);
    const shift = r % ids.length;
    setState(kaboo.setup([...ids.slice(shift), ...ids.slice(0, shift)], options));
  }

  return (
    <div className="game-area kb-area">
      <KabooTable
        view={view}
        name={name}
        canAct
        you="you"
        onMove={(m) => play(m, 'you')}
        tick={state}
        info={t`Difficulty: ${ph({ level: tr(LEVELS[level]) })}`}
      />
      {result && (
        <LocalEnd
          result={result}
          name={name}
          you="you"
          onRematch={rematch}
          gamesWon={<GamesWon won={score.win} lost={score.loss} />}
        />
      )}
      <SetupButton onClick={onChange}>{t`Change options`}</SetupButton>
      <p className="hint">{t`Games against the computer don't award leaderboard points.`}</p>
    </div>
  );
}
