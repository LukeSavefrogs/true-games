import type { MessageDescriptor } from '@lingui/core';
import { t, ph, msg } from '@lingui/core/macro';
import { tris, trisCpuMove, type Mark, type PlayerId, type TrisState } from '@veroplay/shared';
import { PartyPopper } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import type { LocalMode } from '..';
import { varyCpuPause, TRIS } from '../cpuTiming';
import { useSaved } from '../saveLocal';
import { useMarathon } from '../../marathon/context';
import { LocalEnd } from '../../components/EndScreen';
import { Seats } from '../../components/Seats';
import { TurnBanner } from '../../components/TurnBanner';
import { tr } from '../../i18n';
import { MarkIcon, markColor, TrisBoard } from './TrisBoard';

const DIFFICULTY = { facile: 0.4, media: 0.15, impossibile: 0 } as const;
type Difficulty = keyof typeof DIFFICULTY;
const DIFFICULTY_NAMES: Record<Difficulty, MessageDescriptor> = {
  facile: msg`Facile`,
  media: msg`Media`,
  impossibile: msg`Impossibile`,
};

export function TrisLocal({ mode }: { mode: LocalMode }) {
  const vsCpu = mode === 'cpu';
  const seats = useMarathon()?.seats;
  const ids = vsCpu ? ['tu', 'cpu'] : (seats ?? ['p1', 'p2']);
  const names: Record<PlayerId, string> = vsCpu
    ? { tu: t`Tu`, cpu: 'CPU' }
    : { p1: t`Giocatore ${ph({ n: 1 })}`, p2: t`Giocatore ${ph({ n: 2 })}` };

  const [difficulty, setDifficulty] = useSaved<Difficulty>('difficulty', 'media');
  const [round, setRound] = useSaved('round', 0);
  const [state, setState] = useSaved<TrisState>('state', () => tris.setup(ids));
  const [score, setScore] = useSaved<Record<string, number>>('score', {});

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
    const timer = setTimeout(() => {
      const cell = trisCpuMove(state.board, state.turn, DIFFICULTY[difficulty]);
      advance(tris.applyMove(state, { cell }, 'cpu'));
    }, varyCpuPause(TRIS.cpuMoveMs));
    return () => clearTimeout(timer);
  }, [state, current, vsCpu, difficulty]);

  function rematch() {
    const r = round + 1;
    setRound(r);
    setState(tris.setup(r % 2 ? [...ids].reverse() : ids));
  }

  const markOf = (id: PlayerId) => <MarkIcon mark={state.players.indexOf(id) as Mark} size={16} />;
  const status: ReactNode = result ? (
    result.winners.length ? (
      <>
        {vsCpu && result.winners[0] === 'tu' ? t`Hai vinto!` : t`Vince ${ph({ name: names[result.winners[0]] })}!`}{' '}
        <PartyPopper size={20} />
      </>
    ) : (
      t`Pareggio!`
    )
  ) : current === 'tu' ? (
    <>
      {t`Tocca a te`} {markOf('tu')}
    </>
  ) : (
    <>
      {t`Turno di ${ph({ name: names[current!] })}`} {markOf(current!)}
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
        <div className="segmented">
          {(Object.keys(DIFFICULTY) as Difficulty[]).map((d) => (
            <button key={d} className={d === difficulty ? 'active' : ''} onClick={() => setDifficulty(d)}>
              {tr(DIFFICULTY_NAMES[d])}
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
        <span>
          {t`Pari`}: <b>{score.pari ?? 0}</b>
        </span>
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
        <LocalEnd result={result} name={(id) => names[id]} you={vsCpu ? 'tu' : undefined} onRematch={rematch} />
      )}
      {vsCpu && <p className="hint">{t`Le partite contro la CPU non assegnano punti in classifica.`}</p>}
    </div>
  );
}
