import type { MessageDescriptor } from '@lingui/core';
import { msg, t } from '@lingui/core/macro';
import {
  airhockey,
  airHockeyAim,
  airHockeyCpuAim,
  airHockeyCpuInit,
  AIRHOCKEY_OPTIONS,
  defaultOptions,
  type AirHockeyLevel,
  type AirHockeyState,
  type GameOptions,
} from '@veroplay/shared';
import { SlidersHorizontal } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { Choice } from '../../components/ui/Choice';
import type { LocalMode } from '..';
import { gameCovered } from '../../components/dialogOpen';
import { useClockPause } from '../matchClock';
import { EndScreen } from '../../components/EndScreen';
import { GameOptionsForm } from '../../components/GameOptionsForm';
import { tr } from '../../i18n';
import { SetupButton } from '../../marathon/SetupButton';
import { AirHockeyTable } from './AirHockeyTable';
import { Button } from '../../components/ui/Button';
import './airhockey.css';

const LEVELS: Record<AirHockeyLevel, MessageDescriptor> = {
  easy: msg`Easy`,
  medium: msg`Medium`,
  hard: msg`Hard`,
};

/** Practice against the computer: difficulty and options first, then the match. */
export function AirHockeyLocal(_: { mode: LocalMode }) {
  const [options, setOptions] = useState<GameOptions>(() => defaultOptions(AIRHOCKEY_OPTIONS));
  const [level, setLevel] = useState<AirHockeyLevel>('medium');
  const [playing, setPlaying] = useState(false);

  if (!playing) {
    return (
      <div className="game-area">
        <div className="card stack center ah-setup">
          <h2>{t`Practice against the computer`}</h2>
          <Choice
            label={t`Difficulty`}
            options={(Object.keys(LEVELS) as AirHockeyLevel[]).map((l) => ({ value: l, label: tr(LEVELS[l]) }))}
            value={level}
            onChange={setLevel}
          />
          <GameOptionsForm defs={AIRHOCKEY_OPTIONS} values={options} onChange={setOptions} />
          <Button className="btn primary" onClick={() => setPlaying(true)}>
            {t`Start`}
          </Button>
          <p className="hint">{t`Games against the computer don't award leaderboard points.`}</p>
        </div>
      </div>
    );
  }
  return <CpuGame options={options} level={level} onChange={() => setPlaying(false)} />;
}

function CpuGame({ options, level, onChange }: { options: GameOptions; level: AirHockeyLevel; onChange: () => void }) {
  const round = useRef(0);
  // Who serves first alternates: the order of the players changes.
  const ids = () => (round.current % 2 ? ['cpu', 'you'] : ['you', 'cpu']);
  const sim = useRef<AirHockeyState>(null!);
  sim.current ??= airhockey.setup(ids(), options);
  useClockPause(gameCovered);
  const cpu = useRef(airHockeyCpuInit());
  // What the scoreboard shows: it changes only with the goals.
  const [hud, setHud] = useState(() => pick(sim.current));
  const [record, setRecord] = useState({ win: 0, loss: 0 });

  const frame = useCallback(
    (now: number) => {
      const prev = sim.current;
      if (gameCovered()) {
        // The rules or a menu pause the game, the wait before a serve too.
        sim.current = { ...prev, at: now, serveAt: prev.serveAt && prev.serveAt + now - prev.at };
        return sim.current;
      }
      const seat = prev.players.indexOf('cpu');
      const dt = Math.min(0.1, Math.max(0, (now - prev.at) / 1000));
      const next = airhockey.expire!(airHockeyCpuAim(prev, seat, level, cpu.current, now, dt), now);
      sim.current = next;
      if (next.score[0] !== prev.score[0] || next.score[1] !== prev.score[1] || next.winner !== prev.winner) {
        setHud(pick(next));
        if (next.winner !== null) {
          const won = next.players[next.winner] === 'you';
          setRecord((r) => (won ? { ...r, win: r.win + 1 } : { ...r, loss: r.loss + 1 }));
        }
      }
      return next;
    },
    [level],
  );

  const aim = useCallback((x: number, y: number) => {
    const s = sim.current;
    sim.current = airHockeyAim(s, s.players.indexOf('you'), x, y);
  }, []);

  function rematch() {
    round.current++;
    sim.current = airhockey.setup(ids(), options);
    cpu.current = airHockeyCpuInit();
    setHud(pick(sim.current));
  }

  const me = hud.players.indexOf('you');
  const names: [string, string] = me === 0 ? [t`You`, 'CPU'] : ['CPU', t`You`];
  const over = hud.winner !== null;

  return (
    <div className="game-area">
      <AirHockeyTable
        frame={frame}
        me={me}
        table={hud.table}
        names={names}
        score={hud.score}
        target={hud.target}
        onAim={over ? undefined : aim}
        info={
          <>
            <span>
              {t`Won:`} <b>{record.win}</b>
            </span>
            <span>
              {t`Lost:`} <b>{record.loss}</b>
            </span>
            <span>{tr(LEVELS[level])}</span>
          </>
        }
        tools={
          <SetupButton className="ah-options" label={t`Change options`} onClick={onChange}>
            <SlidersHorizontal size={18} />
          </SetupButton>
        }
      />
      {over && (
        <EndScreen
          outcome={hud.winner === me ? 'win' : 'loss'}
          detail={`${hud.score[me]} – ${hud.score[1 - me]}`}
          onRematch={rematch}
        />
      )}
    </div>
  );
}

const pick = (s: AirHockeyState) => ({
  players: s.players,
  table: s.table,
  score: s.score,
  target: s.target,
  winner: s.winner,
});
