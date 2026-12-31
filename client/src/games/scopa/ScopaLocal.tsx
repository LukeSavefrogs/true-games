import { t, ph } from '@lingui/core/macro';
import {
  scopa,
  SCOPA_OPTIONS,
  scopaCpuMove,
  scopaOptions,
  scopaOver,
  scopaCurrent,
  scopaSide,
  scopaView,
  type PlayerId,
  type GameOptions,
  type ScopaMove,
  type ScopaState,
} from '@veroplay/shared';
import { Hand } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { LocalMode } from '..';
import { CPU_THINK_MS, varyCpuPause } from '../cpuTiming';
import { SaveScope, useSaved } from '../saveLocal';
import { useMarathon } from '../../marathon/context';
import { SetupButton } from '../../marathon/SetupButton';
import { LocalEnd } from '../../components/EndScreen';
import { GamesWon } from '../../components/GamesWon';
import { GameOptionsForm } from '../../components/GameOptionsForm';
import { useTurnGap } from '../../components/cards/useTurnGap';
import { TurnBanner } from '../../components/TurnBanner';

import { ScopaTable, sideColor, sideName, SummaryDialog, useSummary } from './ScopaTable';
import { FLIGHT } from '../../components/cards/timing';
import { Button } from '../../components/ui/Button';

/** The team doesn't change between games, even if the seat does. */
const teamKey = (s: ScopaState, side: number) =>
  s.players
    .filter((_, i) => scopaSide(i) === side)
    .sort()
    .join();

export function ScopaLocal({ mode }: { mode: LocalMode }) {
  const vsCpu = mode === 'cpu';
  // In a marathon: two players, straight to the game.
  const marathon = useMarathon();
  const [count, setCount] = useSaved<number | null>('count', marathon ? 2 : null);
  const [rules, setRules] = useSaved<GameOptions>('rules', () => scopaOptions());

  if (count === null) {
    const options = vsCpu
      ? [
          { n: 2, label: t`1 opponent` },
          { n: 4, label: t`3 CPUs (teamed with one)` },
        ]
      : [
          { n: 2, label: t`2 players` },
          { n: 4, label: t`4 players (in pairs)` },
        ];
    return (
      <div className="game-area">
        <div className="card stack center sp-setup">
          <h2>{vsCpu ? t`Who are you playing against?` : t`How many players?`}</h2>
          <GameOptionsForm defs={SCOPA_OPTIONS} values={rules} onChange={setRules} />
          {options.map(({ n, label }) => (
            <Button key={n} className="btn" onClick={() => setCount(n)}>
              {label}
            </Button>
          ))}
          <p className="hint">
            {t`Take cards from the table with a card of equal value or with a sum. Sweeps, cards, coins, settebello and primiera score points. Choose the length above: up to 11 points, a single hand or best of 3.`}
          </p>
        </div>
      </div>
    );
  }

  const ids = vsCpu
    ? ['you', ...Array.from({ length: count - 1 }, (_, i) => `cpu${i + 1}`)]
    : (marathon?.seats ?? Array.from({ length: count }, (_, i) => `p${i + 1}`));
  return (
    <SaveScope key={ids.join()} name="game">
      <ScopaLocalGame ids={ids} rules={rules} vsCpu={vsCpu} onChange={() => setCount(null)} />
    </SaveScope>
  );
}

interface GameProps {
  ids: PlayerId[];
  rules: GameOptions;
  vsCpu: boolean;
  onChange: () => void;
}

function ScopaLocalGame({ ids, rules, vsCpu, onChange }: GameProps) {
  const [round, setRound] = useSaved('round', 0);
  const [state, setState] = useSaved<ScopaState>('state', () => scopa.setup(ids, rules));
  /** Player the hand was shown to (device handoff). */
  const [revealed, setRevealed] = useState<PlayerId | null>(null);
  const [wins, setWins] = useSaved<Record<string, number>>('wins', {});

  const isCpu = (id: PlayerId) => id.startsWith('cpu');
  const nameOf = (id: PlayerId) => {
    if (id === 'you') return t`You`;
    if (isCpu(id)) return ids.length > 2 ? t`CPU ${ph({ n: id.slice(3) })}` : t`CPU`;
    return t`Player ${ph({ n: id.slice(1) })}`;
  };
  const name = (seat: number) => nameOf(state.players[seat]);

  const current = scopaCurrent(state);
  const viewer = vsCpu ? 'you' : (current ?? revealed ?? state.players[0]);
  const view = scopaView(state, viewer);
  const finished = scopaOver(state);
  const summary = useSummary(view.summary, true, finished);
  const covered = !vsCpu && !finished && current !== revealed;
  const settling = useTurnGap(view.turn);

  function play(move: ScopaMove, player: PlayerId) {
    const check = scopa.checkMove(state, move, player);
    if (!check.ok) return;
    const next = scopa.applyMove(state, check.move, player);
    setState(next);
    if (next.winner !== null) {
      const key = teamKey(next, next.winner);
      setWins((w) => ({ ...w, [key]: (w[key] ?? 0) + 1 }));
    }
  }

  useEffect(() => {
    if (!vsCpu || !current || !isCpu(current) || summary.open) return;
    const timer = setTimeout(
      () => play(scopaCpuMove(scopaView(state, current)), current),
      FLIGHT.durationMs + varyCpuPause(CPU_THINK_MS),
    );
    return () => clearTimeout(timer);
  }, [state, current, vsCpu, summary.open]);

  function rematch() {
    const r = round + 1;
    setRound(r);
    setRevealed(null);
    setState(scopa.setup([...ids.slice(r % ids.length), ...ids.slice(0, r % ids.length)], rules));
  }

  const result = scopa.result(state);
  const seatOf = (id: PlayerId) => state.players.indexOf(id);

  return (
    <div className="game-area">
      <ScopaTable
        view={view}
        name={name}
        canPlay={!!current && !isCpu(current) && current === viewer && !covered}
        onMove={(m) => current && play(m, current)}
        you={vsCpu ? 'you' : undefined}
        handCover={
          covered ? (
            <Button className="sp-cover" onClick={() => setRevealed(current)}>
              <Hand size={28} />
              {t`Pass the device to ${ph({ name: current ? nameOf(current) : '' })}`}
              <span className="hint">{t`Tap here when you are ready to see your cards`}</span>
            </Button>
          ) : undefined
        }
      />
      {!summary.open && (
        <TurnBanner
          current={current}
          you={vsCpu ? 'you' : undefined}
          name={nameOf}
          color={(id) => sideColor(scopaSide(seatOf(id)))}
          paused={covered}
          settling={settling}
        />
      )}
      {summary.open && <SummaryDialog view={view} name={name} onClose={summary.close} />}
      {result && (
        <LocalEnd
          result={result}
          name={nameOf}
          you={vsCpu ? 'you' : undefined}
          onRematch={rematch}
          gamesWon={
            <GamesWon
              sides={[0, 1].map((side) => ({
                id: side,
                name: sideName(view, name, side),
                won: wins[teamKey(state, side)] ?? 0,
              }))}
            />
          }
        />
      )}
      <SetupButton onClick={onChange}>{vsCpu ? t`Change opponents or rules` : t`Change players or rules`}</SetupButton>
      {vsCpu && <p className="hint">{t`Games against the CPU do not count towards the leaderboard.`}</p>}
    </div>
  );
}
