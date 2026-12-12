import { tris, type TrisState } from '@veroplay/shared';
import type { OnlineGameProps } from '..';
import { MARKS, TrisBoard } from './TrisBoard';

export function TrisOnline({ room, me, sendMove }: OnlineGameProps) {
  const state = room.state as TrisState | null;
  if (!state) return null;

  const name = (id: string) => room.players.find((p) => p.id === id)?.name ?? '?';
  const current = tris.currentPlayer(state);
  const myIndex = state.players.indexOf(me);

  return (
    <div className="game-area">
      <div className="scoreline">
        {state.players.map((id, i) => (
          <span key={id} className={id === current ? 'active' : ''}>
            {MARKS[i]} {name(id)} {id === me && '(tu)'}
          </span>
        ))}
      </div>
      {!room.result && (
        <p className="status">
          {current === me ? `Tocca a te (${MARKS[myIndex]})` : `Tocca a ${name(current!)}…`}
        </p>
      )}
      <TrisBoard
        board={state.board}
        winLine={state.winLine}
        disabled={current !== me}
        onPlay={(cell) => sendMove({ cell })}
      />
    </div>
  );
}
