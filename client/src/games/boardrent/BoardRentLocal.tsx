import { ph, t } from '@lingui/core/macro';
import {
  BOARD_RENT_OPTIONS,
  boardrent,
  boardRentCpuMove,
  boardRentView,
  defaultOptions,
  randomItem,
  type BoardRentMove,
  type BoardRentState,
  type GameOptions,
  type PlayerId,
} from '@veroplay/shared';
import { useEffect, useMemo, useState } from 'react';
import type { LocalMode } from '..';
import { LocalEnd } from '../../components/EndScreen';
import { useEndShown, useHeld } from '../../components/useEndShown';
import { GameLength } from '../../components/GameClock';
import { GameOptionsForm } from '../../components/GameOptionsForm';
import { SetupButton } from '../../marathon/SetupButton';
import { CPU_ROLL_MS, CPU_THINK_MS, varyCpuPause } from '../cpuTiming';
import { SaveScope, useCountOnce, useSaved } from '../saveLocal';
import { BoardRentTable } from './BoardRentTable';
import { Button } from '../../components/ui/Button';

/** A game against 1–5 CPUs: no points awarded. */
export function BoardRentLocal(_: { mode: LocalMode }) {
  const [options, setOptions] = useSaved<GameOptions>('options', () => defaultOptions(BOARD_RENT_OPTIONS));
  const [count, setCount] = useSaved<number | null>('count', null);

  if (count === null) {
    return (
      <div className="game-area">
        <div className="card stack center">
          <h2>{t`Practice against the computer`}</h2>
          <GameOptionsForm defs={BOARD_RENT_OPTIONS} values={options} onChange={setOptions} />
          <h3>{t`How many opponents?`}</h3>
          <div className="row">
            {[1, 2, 3, 4, 5].map((n) => (
              <Button key={n} className="btn" style={{ minWidth: 48 }} onClick={() => setCount(n)}>
                {n === 1 ? t`1 vs 1` : n}
              </Button>
            ))}
          </div>
          <p className="hint">
            {t`Buy properties, complete the groups and build: the last one not to go bankrupt wins.`}
          </p>
        </div>
      </div>
    );
  }

  const ids = ['you', ...Array.from({ length: count }, (_, i) => `cpu${i + 1}`)];
  return (
    <SaveScope key={ids.join()} name="game">
      <BoardRentGame ids={ids} options={options} onChange={() => setCount(null)} />
    </SaveScope>
  );
}

const isCpu = (id: PlayerId) => id.startsWith('cpu');

function BoardRentGame({ ids, options, onChange }: { ids: PlayerId[]; options: GameOptions; onChange: () => void }) {
  const [state, setState] = useSaved<BoardRentState>('state', () => boardrent.setup(ids, options));
  const [score, setScore] = useSaved('score', { win: 0, loss: 0 });
  const view = useMemo(() => boardRentView(state, 'you'), [state]);

  // Once you're out the game is lost: the CPUs don't play on among themselves.
  const out = !state.alive[state.players.indexOf('you')];
  const result = out ? { winners: state.players.filter((_, i) => state.alive[i]) } : boardrent.result(state);
  const over = result !== null;
  const { shown: ended, busy, onBusy } = useEndShown(over);
  // The score waits too: it would give the result away.
  const shownScore = useHeld(score, over && !ended);
  const current = boardrent.currentPlayer(state);

  const name = (id: PlayerId) => {
    if (id === 'you') return t`You`;
    return ids.length > 2 ? t`CPU ${ph({ n: id.slice(3) })}` : t`CPU`;
  };

  /** Once you're out the clock stops too. */
  const stopClock = (s: BoardRentState): BoardRentState =>
    s.endedAt === null && !s.alive[s.players.indexOf('you')] ? { ...s, endedAt: Date.now() } : s;

  function play(move: BoardRentMove, player: PlayerId) {
    setState((s) => {
      const check = boardrent.checkMove(s, move, player);
      return check.ok ? stopClock(boardrent.applyMove(s, check.move, player)) : s;
    });
  }

  // A draw counts neither way.
  useCountOnce(over, () =>
    setScore((s) =>
      out || result?.winners.length ? (out ? { ...s, loss: s.loss + 1 } : { ...s, win: s.win + 1 }) : s,
    ),
  );

  // The CPUs play once the last move has been shown; in an auction, one of those who can still bid.
  useEffect(() => {
    if (over || busy) return;
    const { auction, draw, phase } = state;
    // Several players can move at once: in an auction, one of the CPUs that can still bid;
    // while choosing pawns or answering a draw, one of those still to do it.
    const cpus = state.players.filter((id, i) => {
      if (!isCpu(id)) return false;
      if (phase === 'pick') return !state.ready?.[i];
      if (draw) return state.alive[i] && i !== draw.from && draw.accepted[i] === null;
      // Nobody bids while a player writes a raise.
      if (!auction?.active[i] || (auction.holder ?? null) !== null) return false;
      return i !== auction.bidder;
    });
    const player = phase === 'pick' || draw || auction ? randomItem(cpus) : current;
    if (!player || !isCpu(player)) return;
    const pause = state.trade || state.phase === 'buy' ? CPU_THINK_MS : CPU_ROLL_MS;
    const timer = setTimeout(() => play(boardRentCpuMove(state, player), player), varyCpuPause(pause));
    return () => clearTimeout(timer);
  }, [state, current, over, busy]);

  // Time limits.
  useEffect(() => {
    const at = boardrent.deadline!(state);
    if (over || at === null) return;
    const timer = setTimeout(
      () => setState((s) => stopClock(boardrent.expire!(s, Math.max(Date.now(), at)))),
      Math.max(0, at - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [state, over]);

  function rematch() {
    setState(boardrent.setup(ids, options));
  }

  return (
    <div className="game-area">
      {shownScore.win + shownScore.loss > 0 && (
        <div className="scoreline">
          <span>
            {t`Won:`} <b>{shownScore.win}</b>
          </span>
          <span>
            {t`Lost:`} <b>{shownScore.loss}</b>
          </span>
        </div>
      )}
      <BoardRentTable
        view={view}
        name={name}
        you="you"
        onMove={(m) => !busy && !over && play(m, 'you')}
        tick={state}
        onBusy={onBusy}
        ended={over}
      />
      {result && ended && (
        <LocalEnd
          result={result}
          name={name}
          you="you"
          onRematch={rematch}
          detail={view.playedMs !== null && <GameLength ms={view.playedMs} />}
        />
      )}
      <SetupButton onClick={onChange}>{t`Change options`}</SetupButton>
      <p className="hint">{t`Games against the computer don't award leaderboard points.`}</p>
    </div>
  );
}
