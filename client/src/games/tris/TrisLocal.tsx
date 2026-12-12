import { tris, trisCpuMove, type Mark, type PlayerId, type TrisState } from '@veroplay/shared';
import { PartyPopper } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import type { LocalMode } from '..';
import { TurnBanner } from '../../components/TurnBanner';
import { MarkIcon, markColor, TrisBoard } from './TrisBoard';

const DIFFICULTY = { facile: 0.4, media: 0.15, impossibile: 0 } as const;
type Difficulty = keyof typeof DIFFICULTY;

export function TrisLocal({ mode }: { mode: LocalMode }) {
  const vsCpu = mode === 'cpu';
  const ids = vsCpu ? ['tu', 'cpu'] : ['p1', 'p2'];
  const names: Record<PlayerId, string> = vsCpu
    ? { tu: 'Tu', cpu: 'CPU' }
    : { p1: 'Giocatore 1', p2: 'Giocatore 2' };

  const [difficulty, setDifficulty] = useState<Difficulty>('media');
  const [round, setRound] = useState(0);
  const [state, setState] = useState<TrisState>(() => tris.setup(ids));
  const [score, setScore] = useState<Record<string, number>>({});

  const result = tris.result(state);
  const current = tris.currentPlayer(state);

  function advance(next: TrisState) {
    setState(next);
    const r = tris.result(next);
    if (r) {
      const key = r.winners[0] ?? 'pari';
      setScore((s) => ({ ...s, [key]: (s[key] ?? 0) + 1 }));
    }
  }

  function play(cell: number) {
    if (!current || (vsCpu && current === 'cpu')) return;
    const check = tris.checkMove(state, { cell }, current);
    if (check.ok) advance(tris.applyMove(state, check.move, current));
  }

  useEffect(() => {
    if (!vsCpu || current !== 'cpu') return;
    const t = setTimeout(() => {
      const cell = trisCpuMove(state.board, state.turn, DIFFICULTY[difficulty]);
      advance(tris.applyMove(state, { cell }, 'cpu'));
    }, 450);
    return () => clearTimeout(t);
  }, [state, current, vsCpu, difficulty]);

  function rematch() {
    const r = round + 1;
    setRound(r);
    setState(tris.setup(r % 2 ? [...ids].reverse() : ids));
  }

  const markOf = (id: PlayerId) => <MarkIcon mark={state.players.indexOf(id) as Mark} size={16} />;
  const status: ReactNode = result
    ? result.winners.length
      ? <>{vsCpu && result.winners[0] === 'tu' ? 'Hai vinto' : `Vince ${names[result.winners[0]]}`}! <PartyPopper size={20} /></>
      : 'Pareggio!'
    : current === 'tu'
      ? <>Tocca a te {markOf('tu')}</>
      : <>Turno di {names[current!]} {markOf(current!)}</>;

  return (
    <div className="game-area">
      {vsCpu && (
        <div className="segmented">
          {(Object.keys(DIFFICULTY) as Difficulty[]).map((d) => (
            <button key={d} className={d === difficulty ? 'active' : ''} onClick={() => setDifficulty(d)}>
              {d}
            </button>
          ))}
        </div>
      )}
      <div className="scoreline">
        {ids.map((id) => (
          <span key={id} className="with-icon">
            {names[id]} {markOf(id)}: <b>{score[id] ?? 0}</b>
          </span>
        ))}
        <span>Pari: <b>{score.pari ?? 0}</b></span>
      </div>
      <p className={`status with-icon ${result ? 'done' : ''}`}>{status}</p>
      <TrisBoard
        board={state.board}
        winLine={state.winLine}
        disabled={!!result || (vsCpu && current === 'cpu')}
        onPlay={play}
        halo={current ? markColor(state.players.indexOf(current)) : undefined}
      />
      <TurnBanner
        current={current}
        you={vsCpu ? 'tu' : undefined}
        name={(id) => names[id]}
        color={(id) => markColor(state.players.indexOf(id))}
        icon={(id) => <MarkIcon mark={state.players.indexOf(id) as Mark} size={44} />}
      />
      {result && (
        <button className="btn primary" onClick={rematch}>
          Rivincita
        </button>
      )}
      {vsCpu && <p className="hint">Le partite contro la CPU non assegnano punti in classifica.</p>}
    </div>
  );
}
