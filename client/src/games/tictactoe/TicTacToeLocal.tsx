import type { MessageDescriptor } from '@lingui/core';
import { t, ph, msg } from '@lingui/core/macro';
import { tictactoe, ticTacToeCpuMove, type Mark, type PlayerId, type TicTacToeState } from '@veroplay/shared';
import { PartyPopper } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { Choice } from '../../components/ui/Choice';
import type { LocalMode } from '..';
import { varyCpuPause, TICTACTOE } from '../cpuTiming';
import { useSaved } from '../saveLocal';
import { useMarathon } from '../../marathon/context';
import { LocalEnd } from '../../components/EndScreen';
import { GamesWon } from '../../components/GamesWon';
import { Seats } from '../../components/Seats';
import { TurnBanner } from '../../components/TurnBanner';
import { tr } from '../../i18n';
import { MarkIcon, markColor, TicTacToeBoard } from './TicTacToeBoard';

const DIFFICULTY = { easy: 0.4, medium: 0.15, impossible: 0 } as const;
type Difficulty = keyof typeof DIFFICULTY;
const DIFFICULTY_NAMES: Record<Difficulty, MessageDescriptor> = {
  easy: msg`Easy`,
  medium: msg({ message: 'Medium', context: 'feminine' }),
  impossible: msg`Impossible`,
};

export function TicTacToeLocal({ mode }: { mode: LocalMode }) {
  const vsCpu = mode === 'cpu';
  const seats = useMarathon()?.seats;
  const ids = vsCpu ? ['you', 'cpu'] : (seats ?? ['p1', 'p2']);
  const names: Record<PlayerId, string> = vsCpu
    ? { you: t`You`, cpu: 'CPU' }
    : { p1: t`Player ${ph({ n: 1 })}`, p2: t`Player ${ph({ n: 2 })}` };

  const [difficulty, setDifficulty] = useSaved<Difficulty>('difficulty', 'medium');
  const [round, setRound] = useSaved('round', 0);
  const [state, setState] = useSaved<TicTacToeState>('state', () => tictactoe.setup(ids));
  const [score, setScore] = useSaved<Record<string, number>>('score', {});

  const result = tictactoe.result(state);
  const current = tictactoe.currentPlayer(state);

  function advance(next: TicTacToeState) {
    setState(next);
    const r = tictactoe.result(next);
    if (r) {
      const key = r.winners[0] ?? 'draw';
      setScore((s) => ({ ...s, [key]: (s[key] ?? 0) + 1 }));
    }
  }

  function play(cell: number) {
    if (!current || (vsCpu && current === 'cpu')) return;
    const check = tictactoe.checkMove(state, { cell }, current);
    if (check.ok) advance(tictactoe.applyMove(state, check.move, current));
  }

  useEffect(() => {
    if (!vsCpu || current !== 'cpu') return;
    const timer = setTimeout(() => {
      const cell = ticTacToeCpuMove(state.board, state.turn, DIFFICULTY[difficulty]);
      advance(tictactoe.applyMove(state, { cell }, 'cpu'));
    }, varyCpuPause(TICTACTOE.cpuMoveMs));
    return () => clearTimeout(timer);
  }, [state, current, vsCpu, difficulty]);

  function rematch() {
    const r = round + 1;
    setRound(r);
    setState(tictactoe.setup(r % 2 ? [...ids].reverse() : ids));
  }

  const markOf = (id: PlayerId) => <MarkIcon mark={state.players.indexOf(id) as Mark} size={16} />;
  const status: ReactNode = result ? (
    result.winners.length ? (
      <>
        {vsCpu && result.winners[0] === 'you' ? t`You won!` : t`${ph({ name: names[result.winners[0]] })} wins!`}{' '}
        <PartyPopper size={20} />
      </>
    ) : (
      t`It's a draw!`
    )
  ) : current === 'you' ? (
    <>
      {t`Your turn`} {markOf('you')}
    </>
  ) : (
    <>
      {t({ message: `${ph({ name: names[current!] })}'s turn`, context: 'tictactoe' })} {markOf(current!)}
    </>
  );

  return (
    <div className="game-area">
      <Seats
        seats={state.players.map((id, i) => ({
          id,
          color: markColor(i),
          active: id === current,
          won: result?.winners.includes(id),
          icon: <MarkIcon mark={i as Mark} size={16} />,
        }))}
        name={(id) => names[id]}
      />
      {vsCpu && (
        <Choice
          label={t`Difficulty`}
          options={(Object.keys(DIFFICULTY) as Difficulty[]).map((d) => ({ value: d, label: tr(DIFFICULTY_NAMES[d]) }))}
          value={difficulty}
          onChange={setDifficulty}
        />
      )}
      <p className={`status with-icon ${result ? 'done' : ''}`}>{status}</p>
      <TicTacToeBoard
        board={state.board}
        winLine={state.winLine}
        disabled={!!result || (vsCpu && current === 'cpu')}
        onPlay={play}
        halo={current ? markColor(state.players.indexOf(current)) : undefined}
      />
      <TurnBanner
        current={current}
        you={vsCpu ? 'you' : undefined}
        name={(id) => names[id]}
        color={(id) => markColor(state.players.indexOf(id))}
        icon={(id) => <MarkIcon mark={state.players.indexOf(id) as Mark} size={44} />}
      />
      {result && (
        <LocalEnd
          result={result}
          name={(id) => names[id]}
          you={vsCpu ? 'you' : undefined}
          onRematch={rematch}
          gamesWon={
            <GamesWon
              sides={ids.map((id) => ({
                id,
                name: (
                  <>
                    {names[id]} {markOf(id)}
                  </>
                ),
                won: score[id] ?? 0,
              }))}
              draws={score.draw ?? 0}
            />
          }
        />
      )}
      {vsCpu && <p className="hint">{t`Games against the CPU do not count towards the leaderboard.`}</p>}
    </div>
  );
}
