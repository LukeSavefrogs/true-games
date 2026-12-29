import type { MessageDescriptor } from '@lingui/core';
import { msg, ph, t } from '@lingui/core/macro';
import {
  defaultOptions,
  PADDLES_OPTIONS,
  paddles,
  paddlesAdvance,
  paddlesAim,
  paddlesCpuAim,
  paddlesCpuInit,
  type GameOptions,
  type PaddlesLevel,
  type PaddlesState,
  type PlayerId,
} from '@veroplay/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { LocalMode } from '..';
import { LocalEnd } from '../../components/EndScreen';
import { GameOptionsForm } from '../../components/GameOptionsForm';
import { dialogOpen } from '../../components/dialogOpen';
import { Button } from '../../components/ui/Button';
import { Choice } from '../../components/ui/Choice';
import { tr } from '../../i18n';
import { useMarathon } from '../../marathon/context';
import { SetupButton } from '../../marathon/SetupButton';
import { SaveScope, useSaved } from '../saveLocal';
import { PaddlesTable } from './PaddlesTable';
import './paddles.css';

const LEVELS: Record<PaddlesLevel, MessageDescriptor> = {
  easy: msg`Easy`,
  medium: msg`Medium`,
  hard: msg`Hard`,
};

export function PaddlesLocal({ mode }: { mode: LocalMode }) {
  const [options, setOptions] = useSaved<GameOptions>('options', () => defaultOptions(PADDLES_OPTIONS));
  const [level, setLevel] = useSaved<PaddlesLevel>('level', 'easy');
  // In a marathon: standard rules, straight to the game.
  const [playing, setPlaying] = useSaved('playing', !!useMarathon());
  const vsCpu = mode === 'cpu';

  if (!playing) {
    return (
      <div className="game-area">
        <div className="card stack center pd-setup">
          <h2>{vsCpu ? t`Practice against the computer` : t`Two players on the same device`}</h2>
          {vsCpu && (
            <Choice
              label={t`Difficulty`}
              options={(Object.keys(LEVELS) as PaddlesLevel[]).map((l) => ({ value: l, label: tr(LEVELS[l]) }))}
              value={level}
              onChange={setLevel}
            />
          )}
          <GameOptionsForm defs={PADDLES_OPTIONS} values={options} onChange={setOptions} />
          <p className="hint pd-touch-hint">
            {vsCpu
              ? t`Drag on the field to move your paddle`
              : t`Sit at the two ends of the device: each one drags on their half of the field`}
          </p>
          <p className="hint pd-keys-hint">
            {vsCpu
              ? t`Mouse or arrows to move your paddle, P to pause`
              : t`At the bottom: mouse or arrows. At the top: A and D. P to pause`}
          </p>
          <Button className="btn primary" onClick={() => setPlaying(true)}>
            {t`Start`}
          </Button>
        </div>
      </div>
    );
  }
  return (
    <SaveScope name="game">
      <PaddlesGame vsCpu={vsCpu} options={options} level={level} onChange={() => setPlaying(false)} />
    </SaveScope>
  );
}

interface GameProps {
  vsCpu: boolean;
  options: GameOptions;
  level: PaddlesLevel;
  onChange: () => void;
}

function PaddlesGame({ vsCpu, options, level, onChange }: GameProps) {
  const seats = useMarathon()?.seats;
  // The first one is always at the bottom, wherever they sit in the rules.
  const [near, far] = vsCpu ? ['you', 'cpu'] : ['p1', 'p2'];
  const names: Record<PlayerId, string> = vsCpu
    ? { you: t`You`, cpu: 'CPU' }
    : { p1: t`Player ${ph({ n: 1 })}`, p2: t`Player ${ph({ n: 2 })}` };

  const [round, setRound] = useSaved('round', 0);
  const [wins, setWins] = useSaved<Record<string, number>>('wins', {});
  // Saved at every point: after a reload the game goes on with a new serve.
  const [shown, setShown] = useSaved<PaddlesState>('state', () => paddles.setup(seats ?? [near, far], options));
  const sim = useRef<PaddlesState>(null!);
  sim.current ??= paddles.pause!(shown, Date.now());
  const cpu = useRef(paddlesCpuInit());
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const result = paddles.result(shown);
  const seat = shown.players.indexOf(near);

  const frame = useCallback(
    (now: number) => {
      const prev = sim.current;
      if (pausedRef.current) {
        sim.current = { ...prev, at: now };
        return sim.current;
      }
      const dt = Math.min(0.1, Math.max(0, (now - prev.at) / 1000));
      const aimed = vsCpu ? paddlesCpuAim(prev, prev.players.indexOf('cpu'), level, cpu.current, dt) : prev;
      const next = paddlesAdvance(aimed, now);
      sim.current = next;
      if (next.score[0] !== prev.score[0] || next.score[1] !== prev.score[1]) {
        setShown(next);
        if (next.winner !== null) {
          const winner = next.players[next.winner];
          setWins((w) => ({ ...w, [winner]: (w[winner] ?? 0) + 1 }));
        }
      }
      return next;
    },
    [level, vsCpu],
  );

  const aim = useCallback((mine: number, x: number) => {
    if (!pausedRef.current) sim.current = paddlesAim(sim.current, mine, x);
  }, []);

  // Leaving the tab or opening the rules (or any window) pauses the game.
  useEffect(() => {
    if (result) return;
    const onHide = () => document.hidden && setPaused(true);
    document.addEventListener('visibilitychange', onHide);
    const watch = setInterval(() => dialogOpen() && setPaused(true), 100);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      clearInterval(watch);
    };
  }, [!result]);

  function rematch() {
    const r = round + 1;
    setRound(r);
    // The first serve goes to the other one.
    sim.current = paddles.setup(r % 2 ? [far, near] : [near, far], options);
    cpu.current = paddlesCpuInit();
    setPaused(false);
    setShown(sim.current);
  }

  return (
    <div className="game-area pd-area">
      <PaddlesTable
        frame={frame}
        seat={seat}
        me={vsCpu ? seat : null}
        both={!vsCpu}
        players={shown.players}
        names={shown.players.map((id) => names[id])}
        score={shown.score}
        theme={shown.theme}
        target={shown.target}
        onAim={result ? undefined : aim}
        pause={result ? undefined : { on: paused, set: setPaused }}
      />
      {result && (
        <LocalEnd
          result={result}
          name={(id) => names[id]}
          you={vsCpu ? 'you' : undefined}
          onRematch={rematch}
          detail={`${shown.score[seat]} – ${shown.score[1 - seat]}`}
        />
      )}
      <div className="scoreline">
        {[near, far].map((id) => (
          <span key={id}>
            {names[id]}: <b>{wins[id] ?? 0}</b>
          </span>
        ))}
        {vsCpu && <span className="muted">{tr(LEVELS[level])}</span>}
      </div>
      <SetupButton onClick={onChange}>{t`Change options`}</SetupButton>
      {vsCpu && <p className="hint">{t`Games against the computer don't award leaderboard points.`}</p>}
    </div>
  );
}
