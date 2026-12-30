import { t, ph } from '@lingui/core/macro';
import {
  domino,
  dominoCpuMove,
  dominoCurrent,
  DOMINO_OPTIONS,
  dominoOptions,
  dominoRestartClock,
  dominoSide,
  dominoView,
  type DominoMove,
  type DominoState,
  type GameOptions,
  type PlayerId,
} from '@veroplay/shared';
import { useEffect, useState } from 'react';
import { Choice } from '../../components/ui/Choice';
import type { LocalMode } from '..';
import { CPU_THINK_MS, varyCpuPause } from '../cpuTiming';
import { SaveScope, useSaved } from '../saveLocal';
import { FLIGHT } from '../../components/cards/timing';
import { useTurnGap } from '../../components/cards/useTurnGap';
import { LocalEnd } from '../../components/EndScreen';
import { GamesWon } from '../../components/GamesWon';
import { GameOptionsForm } from '../../components/GameOptionsForm';
import { TurnBanner } from '../../components/TurnBanner';
import { DominoTable, sideColor, sideName, SummaryDialog, useSummary } from './DominoTable';
import { Button } from '../../components/ui/Button';

/** Against the computer only: the hands are secret, so there is no game on one device. */
export function DominoLocal(_: { mode: LocalMode }) {
  const [count, setCount] = useSaved<2 | 4>('count', 2);
  const [rules, setRules] = useSaved<GameOptions>('rules', () => ({ ...dominoOptions() }));
  const [playing, setPlaying] = useSaved('playing', false);

  if (!playing) {
    // "With 4 players" only matters at a table of four.
    const defs = count === 4 ? DOMINO_OPTIONS : DOMINO_OPTIONS.filter((o) => o.id !== 'teams');
    return (
      <div className="game-area">
        <div className="card stack center dm-setup">
          <h2>{t`Practice against the computer`}</h2>
          <Choice
            label={t`Players`}
            options={[
              { value: 2, label: t`1 vs 1` },
              { value: 4, label: t`4 players` },
            ]}
            value={count}
            onChange={setCount}
          />
          <GameOptionsForm defs={defs} values={rules} onChange={setRules} />
          <Button className="btn primary" onClick={() => setPlaying(true)}>
            {t`Start`}
          </Button>
          <p className="hint">
            {t`Match your tiles to the numbers on the open ends. Whoever runs out of tiles wins the hand and scores the opponents' pips.`}
          </p>
        </div>
      </div>
    );
  }
  const ids = ['you', ...Array.from({ length: count - 1 }, (_, i) => `cpu${i + 1}`)];
  return (
    <SaveScope key={ids.join()} name="game">
      <DominoLocalGame ids={ids} rules={rules} onChange={() => setPlaying(false)} />
    </SaveScope>
  );
}

/** The side doesn't change between games, even if the seat does. */
const sideKey = (s: DominoState, side: number) =>
  s.players
    .filter((_, i) => dominoSide(s, i) === side)
    .sort()
    .join();

function DominoLocalGame({ ids, rules, onChange }: { ids: PlayerId[]; rules: GameOptions; onChange: () => void }) {
  const [round, setRound] = useSaved('round', 0);
  const [state, setState] = useSaved<DominoState>('state', () => domino.setup(ids, rules));
  const [wins, setWins] = useSaved<Record<string, number>>('wins', {});
  const [clock, setClock] = useState(0);

  const isCpu = (id: PlayerId) => id.startsWith('cpu');
  const nameOf = (id: PlayerId) => {
    if (id === 'you') return t`You`;
    return ids.length > 2 ? t`CPU ${ph({ n: id.slice(3) })}` : t`CPU`;
  };
  const name = (seat: number) => nameOf(state.players[seat]);
  const current = dominoCurrent(state);
  const view = dominoView(state, 'you');
  const summary = useSummary(view.summary, true, state.winners !== null);
  const settling = useTurnGap(view.turn);

  function advance(next: DominoState) {
    setState(next);
    if (next.winners && !state.winners) {
      for (const side of next.winners) {
        const key = sideKey(next, side);
        setWins((w) => ({ ...w, [key]: (w[key] ?? 0) + 1 }));
      }
    }
  }

  function play(move: DominoMove, player: PlayerId) {
    const check = domino.checkMove(state, move, player);
    if (check.ok) advance(domino.applyMove(state, check.move, player));
  }

  // The computers play after a pause, while the summary is closed.
  useEffect(() => {
    if (!current || !isCpu(current) || summary.open) return;
    const timer = setTimeout(
      () => play(dominoCpuMove(dominoView(state, current)), current),
      FLIGHT.durationMs + varyCpuPause(CPU_THINK_MS),
    );
    return () => clearTimeout(timer);
  }, [state, current, summary.open]);

  // Time limit: the move is played by itself.
  useEffect(() => {
    const at = domino.deadline!(state);
    if (at === null || summary.open) return;
    const timer = setTimeout(() => advance(domino.expire!(state, Date.now())), Math.max(0, at - Date.now()));
    return () => clearTimeout(timer);
  }, [state, summary.open]);

  // The clock waited while the summary was open.
  function closeSummary() {
    summary.close();
    setState((s) => dominoRestartClock(s, Date.now()));
    setClock((c) => c + 1);
  }

  function rematch() {
    const r = round + 1;
    setRound(r);
    setState(domino.setup([...ids.slice(r % ids.length), ...ids.slice(0, r % ids.length)], rules));
  }

  const result = domino.result(state);
  const sides = state.pairs ? [0, 1] : state.players.map((_, i) => i);

  return (
    <div className="game-area">
      <DominoTable
        view={view}
        name={name}
        canPlay={current === 'you' && !summary.open}
        onMove={(m) => play(m, 'you')}
        clock={clock}
        you="you"
      />
      {!summary.open && (
        <TurnBanner
          current={current}
          you="you"
          name={nameOf}
          color={(id) => sideColor(dominoSide(state, state.players.indexOf(id)))}
          settling={settling}
        />
      )}
      {summary.open && <SummaryDialog view={view} name={name} onClose={closeSummary} />}
      {result && (
        <LocalEnd
          result={result}
          name={nameOf}
          you="you"
          onRematch={rematch}
          gamesWon={
            <GamesWon
              sides={sides.map((side) => ({
                id: side,
                name: sideName(view, name, side),
                won: wins[sideKey(state, side)] ?? 0,
              }))}
            />
          }
        />
      )}
      <Button className="btn" onClick={onChange}>
        {t`Change opponents or rules`}
      </Button>
      <p className="hint">{t`Games against the computer don't award leaderboard points.`}</p>
    </div>
  );
}
