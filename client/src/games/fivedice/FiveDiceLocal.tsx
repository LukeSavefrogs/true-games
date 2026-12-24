import type { MessageDescriptor } from '@lingui/core';
import { msg, ph, t } from '@lingui/core/macro';
import {
  fivedice,
  fiveDiceCpuMove,
  type FiveDiceLevel,
  type FiveDiceMove,
  type FiveDiceState,
  type PlayerId,
} from '@veroplay/shared';
import { useEffect } from 'react';
import { Choice } from '../../components/ui/Choice';
import type { LocalMode } from '..';
import { CPU_ROLL_MS, CPU_THINK_MS, varyCpuPause } from '../cpuTiming';
import { DICE_ROLL_MS } from '../../components/dice';
import { SaveScope, useSaved } from '../saveLocal';
import { LocalEnd } from '../../components/EndScreen';
import { tr } from '../../i18n';
import { SetupButton } from '../../marathon/SetupButton';
import { FiveDiceRules } from './FiveDiceRules';
import { FiveDiceTable } from './FiveDiceTable';
import { Button } from '../../components/ui/Button';
import './fivedice.css';

const LEVEL_NAMES: Record<FiveDiceLevel, MessageDescriptor> = {
  easy: msg`Easy`,
  medium: msg({ message: 'Medium', context: 'feminine' }),
  hard: msg`Hard`,
};

/** Against the computer only: 5 Dice has no game for several people on one device. */
export function FiveDiceLocal(_: { mode: LocalMode }) {
  const [level, setLevel] = useSaved<FiveDiceLevel>('level', 'medium');
  const [players, setPlayers] = useSaved<2 | 3 | 4>('players', 2);
  const [playing, setPlaying] = useSaved('playing', false);

  if (!playing) {
    return (
      <div className="game-area">
        <div className="card stack center">
          <h2>{t`Practice against the computer`}</h2>
          <Choice
            label={t`Players`}
            options={([2, 3, 4] as const).map((n) => ({
              value: n,
              label: <>{n === 2 ? t`1 vs 1` : t`You and ${ph({ cpus: n - 1 })} computers`}</>,
            }))}
            value={players}
            onChange={setPlayers}
          />
          <Choice
            label={t`Difficulty`}
            options={(Object.keys(LEVEL_NAMES) as FiveDiceLevel[]).map((d) => ({
              value: d,
              label: tr(LEVEL_NAMES[d]),
            }))}
            value={level}
            onChange={setLevel}
          />
          <Button className="btn primary" onClick={() => setPlaying(true)}>
            {t`Start`}
          </Button>
        </div>
      </div>
    );
  }
  const ids = ['you', ...Array.from({ length: players - 1 }, (_, i) => `cpu${i + 1}`)];
  return (
    <SaveScope key={ids.join()} name="game">
      <FiveDiceGame ids={ids} level={level} onChange={() => setPlaying(false)} />
    </SaveScope>
  );
}

function FiveDiceGame({ ids, level, onChange }: { ids: PlayerId[]; level: FiveDiceLevel; onChange: () => void }) {
  const isCpu = (id: PlayerId) => id.startsWith('cpu');
  const name = (id: PlayerId) => (id === 'you' ? t`You` : ids.length > 2 ? `CPU ${id.slice(3)}` : 'CPU');
  const seats = ids.map((id) => ({ id, name: name(id), avatar: null, frame: null }));

  const [round, setRound] = useSaved('round', 0);
  const [state, setState] = useSaved<FiveDiceState>('state', () => fivedice.setup(ids));
  const [score, setScore] = useSaved<Record<string, number>>('score', {});
  const result = fivedice.result(state);
  const current = fivedice.currentPlayer(state);

  function advance(next: FiveDiceState) {
    setState(next);
    const r = fivedice.result(next);
    if (r) {
      const keys = r.winners.length ? r.winners : ['draw'];
      setScore((s) => ({ ...s, ...Object.fromEntries(keys.map((k) => [k, (s[k] ?? 0) + 1])) }));
    }
  }

  function play(move: FiveDiceMove) {
    if (!current || isCpu(current)) return;
    const check = fivedice.checkMove(state, move, current);
    if (check.ok) advance(fivedice.applyMove(state, check.move, current));
  }

  useEffect(() => {
    if (!current || !isCpu(current)) return;
    const timer = setTimeout(
      () => advance(fivedice.applyMove(state, fiveDiceCpuMove(state, level), current)),
      state.rolls ? DICE_ROLL_MS + varyCpuPause(CPU_THINK_MS) : varyCpuPause(CPU_ROLL_MS),
    );
    return () => clearTimeout(timer);
  }, [state, current, level]);

  function rematch() {
    const r = round + 1;
    setRound(r);
    // Who starts goes round the table.
    setState(fivedice.setup([...ids.slice(r % ids.length), ...ids.slice(0, r % ids.length)]));
  }

  return (
    <div className="game-area">
      {(round > 0 || Object.keys(score).length > 0) && (
        <div className="scoreline">
          {ids.map((id) => (
            <span key={id}>
              {name(id)}: <b>{score[id] ?? 0}</b>
            </span>
          ))}
        </div>
      )}
      <FiveDiceTable view={state} players={seats} you="you" onMove={play} Rules={FiveDiceRules} />
      {result && <LocalEnd result={result} name={name} you="you" onRematch={rematch} />}
      <SetupButton onClick={onChange}>{t`Change options`}</SetupButton>
      <p className="hint">{t`Games against the computer don't award leaderboard points.`}</p>
    </div>
  );
}
