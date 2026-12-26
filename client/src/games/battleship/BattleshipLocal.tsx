import type { MessageDescriptor } from '@lingui/core';
import { msg, t } from '@lingui/core/macro';
import {
  battleship,
  battleshipCpuShot,
  BATTLESHIP_OPTIONS,
  battleshipRandomPlacements,
  battleshipView,
  defaultOptions,
  type BattleshipLevel,
  type BattleshipMove,
  type BattleshipState,
  type GameOptions,
  type PlayerId,
} from '@veroplay/shared';
import { useEffect, useMemo } from 'react';
import { Choice } from '../../components/ui/Choice';
import type { LocalMode } from '..';
import { BATTLESHIP, varyCpuPause } from '../cpuTiming';
import { SaveScope, useSaved } from '../saveLocal';
import { LocalEnd } from '../../components/EndScreen';
import { GameOptionsForm } from '../../components/GameOptionsForm';
import { tr } from '../../i18n';
import { BattleshipTable } from './BattleshipTable';
import { SetupButton } from '../../marathon/SetupButton';
import { Button } from '../../components/ui/Button';

const LEVELS: BattleshipLevel[] = ['easy', 'medium', 'hard'];
const LEVEL_NAMES: Record<BattleshipLevel, MessageDescriptor> = {
  easy: msg`Easy`,
  medium: msg({ message: 'Medium', context: 'feminine' }),
  hard: msg`Hard`,
};

/** Training against the computer (only this: the fleets must stay secret, so not two on one device). */
export function BattleshipLocal(_: { mode: LocalMode }) {
  const [options, setOptions] = useSaved<GameOptions>('options', () => defaultOptions(BATTLESHIP_OPTIONS));
  const [level, setLevel] = useSaved<BattleshipLevel>('level', 'medium');
  const [playing, setPlaying] = useSaved('playing', false);

  if (!playing) {
    return (
      <div className="game-area">
        <div className="card stack center bs-setup">
          <h2>{t`Practice against the computer`}</h2>
          <Choice
            label={t`Difficulty`}
            options={LEVELS.map((l) => ({ value: l, label: tr(LEVEL_NAMES[l]) }))}
            value={level}
            onChange={setLevel}
          />
          <GameOptionsForm defs={BATTLESHIP_OPTIONS} values={options} onChange={setOptions} />
          <Button className="btn primary" onClick={() => setPlaying(true)}>
            {t`Start`}
          </Button>
        </div>
      </div>
    );
  }
  return (
    <SaveScope name="game">
      <BattleshipGame options={options} level={level} onChange={() => setPlaying(false)} />
    </SaveScope>
  );
}

const IDS = ['you', 'cpu'];

/** A new game where the computer has already placed its fleet. */
function start(players: PlayerId[], options: GameOptions): BattleshipState {
  const s = battleship.setup(players, options);
  return battleship.applyMove(s, { place: battleshipRandomPlacements(s.land) }, 'cpu');
}

function BattleshipGame({
  options,
  level,
  onChange,
}: {
  options: GameOptions;
  level: BattleshipLevel;
  onChange: () => void;
}) {
  // Leaving the page now loses the game: LocalPage asks first.
  const names: Record<PlayerId, string> = { you: t`You`, cpu: 'CPU' };
  const [round, setRound] = useSaved('round', 0);
  const [state, setState] = useSaved<BattleshipState>('state', () => start(IDS, options));
  const [score, setScore] = useSaved<Record<string, number>>('score', {});
  const view = useMemo(() => battleshipView(state, 'you'), [state]);
  const result = battleship.result(state);
  const current = battleship.currentPlayer(state);

  function advance(next: BattleshipState) {
    setState(next);
    const r = battleship.result(next);
    if (r) setScore((s) => ({ ...s, [r.winners[0]]: (s[r.winners[0]] ?? 0) + 1 }));
  }

  function send(move: BattleshipMove) {
    const check = battleship.checkMove(state, move, 'you');
    if (check.ok) advance(battleship.applyMove(state, check.move, 'you'));
  }

  // The computer fires after a short pause, so each shot can be followed.
  useEffect(() => {
    if (current !== 'cpu') return;
    const timer = setTimeout(() => {
      const me = state.players.indexOf('cpu');
      const cell = battleshipCpuShot(battleshipView(state, 'cpu').seas[1 - me], state.land, level);
      advance(battleship.applyMove(state, { fire: cell }, 'cpu'));
    }, varyCpuPause(BATTLESHIP.cpuShotMs));
    return () => clearTimeout(timer);
  }, [state, current, level]);

  // Time limits.
  useEffect(() => {
    const at = battleship.deadline!(state);
    if (at === null) return;
    const timer = setTimeout(() => advance(battleship.expire!(state, Date.now())), Math.max(0, at - Date.now()));
    return () => clearTimeout(timer);
  }, [state]);

  function rematch() {
    const r = round + 1;
    setRound(r);
    // Who fires first alternates.
    setState(start(r % 2 ? [...IDS].reverse() : IDS, options));
  }

  return (
    <div className="game-area">
      <BattleshipTable
        view={view}
        name={(id) => names[id]}
        you="you"
        canFire={current === 'you'}
        onFire={(cell) => send({ fire: cell })}
        onPlace={(place) => send({ place })}
        tick={state}
        extra={
          <div className="scoreline">
            {IDS.map((id) => (
              <span key={id}>
                {names[id]}: <b>{score[id] ?? 0}</b>
              </span>
            ))}
          </div>
        }
      />
      {result && <LocalEnd result={result} name={(id) => names[id]} you="you" onRematch={rematch} />}
      <SetupButton onClick={onChange}>{t`Change options`}</SetupButton>
      <p className="hint">{t`Games against the computer don't award leaderboard points.`}</p>
    </div>
  );
}
