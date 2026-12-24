import type { MessageDescriptor } from '@lingui/core';
import { msg, ph, t } from '@lingui/core/macro';
import {
  chess,
  chessCpuAcceptsDraw,
  chessView,
  CHESS_OPTIONS,
  defaultOptions,
  type ChessMove,
  type ChessSide,
  type ChessState,
  type GameOptions,
  type PlayerId,
} from '@veroplay/shared';
import { TriangleAlert } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Choice } from '../../components/ui/Choice';
import type { LocalMode } from '..';
import { CHESS, CPU_DRAW_ANSWER_MS, varyCpuPause } from '../cpuTiming';
import { SaveScope, useSaved } from '../saveLocal';
import { LocalEnd } from '../../components/EndScreen';
import { GameOptionsForm } from '../../components/GameOptionsForm';
import { tr } from '../../i18n';
import { useMarathon } from '../../marathon/context';
import { SetupButton } from '../../marathon/SetupButton';
import { ChessTable } from './ChessTable';
import { stockfishMove, stockfishLoading, type ChessLevel } from './stockfish';
import { Button } from '../../components/ui/Button';

const LEVELS: ChessLevel[] = ['easy', 'medium', 'hard'];
const LEVEL_NAMES: Record<ChessLevel, MessageDescriptor> = {
  easy: msg`Easy`,
  medium: msg({ message: 'Medium', context: 'feminine' }),
  hard: msg`Hard`,
};

export function ChessLocal({ mode }: { mode: LocalMode }) {
  const [options, setOptions] = useSaved<GameOptions>('options', () => defaultOptions(CHESS_OPTIONS));
  const [level, setLevel] = useSaved<ChessLevel>('level', 'medium');
  // In a marathon: standard rules, straight to the game.
  const [playing, setPlaying] = useSaved('playing', !!useMarathon());
  const vsCpu = mode === 'cpu';

  if (!playing) {
    return (
      <div className="game-area">
        <div className="card stack center chess-setup">
          <h2>{vsCpu ? t`Practice against the computer` : t`Two players on the same device`}</h2>
          {vsCpu && (
            <Choice
              label={t`Difficulty`}
              options={LEVELS.map((d) => ({ value: d, label: tr(LEVEL_NAMES[d]) }))}
              value={level}
              onChange={setLevel}
            />
          )}
          <GameOptionsForm defs={CHESS_OPTIONS} values={options} onChange={setOptions} />
          <Button className="btn primary" onClick={() => setPlaying(true)}>
            {t`Start`}
          </Button>
        </div>
      </div>
    );
  }
  return (
    <SaveScope name="game">
      <ChessGame vsCpu={vsCpu} options={options} level={level} onChange={() => setPlaying(false)} />
    </SaveScope>
  );
}

interface GameProps {
  vsCpu: boolean;
  options: GameOptions;
  level: ChessLevel;
  onChange: () => void;
}

function ChessGame({ vsCpu, options, level, onChange }: GameProps) {
  const seats = useMarathon()?.seats;
  const ids = vsCpu ? ['you', 'cpu'] : (seats ?? ['p1', 'p2']);
  const names: Record<PlayerId, string> = vsCpu
    ? { you: t`You`, cpu: 'CPU' }
    : { p1: t`Player ${ph({ n: 1 })}`, p2: t`Player ${ph({ n: 2 })}` };

  const [round, setRound] = useSaved('round', 0);
  const [state, setState] = useSaved<ChessState>('state', () => chess.setup(ids, options));
  const [score, setScore] = useSaved<Record<string, number>>('score', {});
  const view = useMemo(() => chessView(state), [state]);
  const result = chess.result(state);
  const current = chess.currentPlayer(state);
  const cpuSide = state.players.indexOf('cpu') as ChessSide | -1;

  function advance(next: ChessState) {
    setState(next);
    const r = chess.result(next);
    if (r) {
      const key = r.winners[0] ?? 'draw';
      setScore((s) => ({ ...s, [key]: (s[key] ?? 0) + 1 }));
    }
  }

  function apply(move: ChessMove, player: PlayerId) {
    const check = chess.checkMove(state, move, player);
    if (check.ok) advance(chess.applyMove(state, check.move, player));
  }

  // The computer (Stockfish) thinks after a short pause, so the last move can be seen.
  // The first time it is also downloaded, which can take a few seconds on a slow connection: a notice says so.
  const [preparing, setPreparing] = useState(false);
  // Stockfish couldn't be downloaded or started: the computer plays random moves, and says so.
  const [weak, setWeak] = useState(false);
  useEffect(() => {
    if (!vsCpu || current !== 'cpu') return;
    let stale = false;
    if (stockfishLoading()) setPreparing(true);
    const timer = setTimeout(
      () => {
        void stockfishMove(state.fen, level).then(({ random, ...move }) => {
          if (stale) return;
          setWeak(!!random);
          apply(move, 'cpu');
        });
      },
      state.clocks ? CHESS.cpuPauseWithClockMs : varyCpuPause(CHESS.cpuPauseMs),
    );
    return () => {
      stale = true;
      clearTimeout(timer);
      setPreparing(false);
    };
  }, [state, current, vsCpu, level]);

  // The computer answers a draw offer after a moment: yes if it isn't ahead.
  useEffect(() => {
    if (!vsCpu || cpuSide < 0 || state.drawOffer === null || state.drawOffer === cpuSide || result) return;
    const timer = setTimeout(() => {
      apply({ draw: chessCpuAcceptsDraw(state, cpuSide as ChessSide) ? 'accept' : 'decline' }, 'cpu');
    }, varyCpuPause(CPU_DRAW_ANSWER_MS));
    return () => clearTimeout(timer);
  }, [state, vsCpu, cpuSide, result]);

  // Clocks.
  useEffect(() => {
    const at = chess.deadline!(state);
    if (at === null) return;
    const timer = setTimeout(() => advance(chess.expire!(state, Date.now())), Math.max(0, at - Date.now()));
    return () => clearTimeout(timer);
  }, [state]);

  function rematch() {
    const r = round + 1;
    setRound(r);
    // The colors swap: white starts.
    setState(chess.setup(r % 2 ? [...ids].reverse() : ids, options));
  }

  return (
    <div className="game-area">
      <ChessTable
        view={view}
        name={(id) => names[id]}
        you={vsCpu ? 'you' : undefined}
        canPlay={!result && !(vsCpu && current === 'cpu')}
        onPlay={(move) => current && apply(move, current)}
        onDraw={(draw, side) => apply({ draw }, state.players[side])}
        onResign={(side) => apply({ resign: true }, state.players[side])}
        cpu={vsCpu ? 'cpu' : undefined}
        tick={state}
        status={preparing ? t`The computer is getting ready…` : undefined}
        extra={
          <div className="scoreline">
            {ids.map((id) => (
              <span key={id}>
                {names[id]}: <b>{score[id] ?? 0}</b>
              </span>
            ))}
            <span>
              {t`Draws`}: <b>{score.draw ?? 0}</b>
            </span>
          </div>
        }
      />
      {result && (
        <LocalEnd result={result} name={(id) => names[id]} you={vsCpu ? 'you' : undefined} onRematch={rematch} />
      )}
      {weak && (
        <p className="notice warning" role="status">
          <TriangleAlert size={18} aria-hidden />
          {t`The computer's engine couldn't be downloaded (are you offline?): for now it plays random moves, so it is much weaker than the chosen level.`}
        </p>
      )}
      <SetupButton onClick={onChange}>{t`Change options`}</SetupButton>
      {vsCpu && <p className="hint">{t`Games against the computer don't award leaderboard points.`}</p>}
    </div>
  );
}
