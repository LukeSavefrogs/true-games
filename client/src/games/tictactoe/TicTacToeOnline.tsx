import { t, ph } from '@lingui/core/macro';
import { tictactoe, type Mark, type TicTacToeState } from '@veroplay/shared';
import type { OnlineGameProps } from '..';
import { Seats } from '../../components/Seats';
import { TurnBanner } from '../../components/TurnBanner';

import { MarkIcon, markColor, TicTacToeBoard } from './TicTacToeBoard';

export function TicTacToeOnline({ room, me, sendMove }: OnlineGameProps) {
  const state = room.state as TicTacToeState | null;
  if (!state) return null;

  const name = (id: string) => room.players.find((p) => p.id === id)?.name ?? '?';
  const current = tictactoe.currentPlayer(state);
  const myIndex = me ? state.players.indexOf(me) : -1;

  return (
    <div className="game-area">
      <Seats
        seats={state.players.map((id, i) => ({
          id,
          color: markColor(i),
          active: id === current,
          icon: <MarkIcon mark={i as Mark} size={16} />,
        }))}
        name={name}
        you={me}
      />
      {!room.result && (
        <p className="status with-icon">
          {current === me ? (
            <>
              {t`Tocca a te`} <MarkIcon mark={myIndex as Mark} />
            </>
          ) : (
            t`Tocca a ${ph({ name: name(current!) })}…`
          )}
        </p>
      )}
      <TicTacToeBoard
        board={state.board}
        winLine={state.winLine}
        disabled={current !== me}
        onPlay={(cell) => sendMove({ cell })}
        halo={current ? markColor(state.players.indexOf(current)) : undefined}
      />
      <TurnBanner
        current={current}
        you={me}
        name={name}
        color={(id) => markColor(state.players.indexOf(id))}
        icon={(id) => <MarkIcon mark={state.players.indexOf(id) as Mark} size={44} />}
      />
    </div>
  );
}
