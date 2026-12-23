import { t } from '@lingui/core/macro';
import { ludo, ludoCpuMove, type LudoMove, type LudoState, type PlayerId } from '@veroplay/shared';
import { useEffect } from 'react';
import type { LocalMode } from '..';
import { CPU_ROLL_MS, LUDO, varyCpuPause } from '../cpuTiming';
import { DICE_ROLL_MS } from '../../components/dice';
import { SaveScope, useSaved } from '../saveLocal';
import { useMarathon } from '../../marathon/context';
import { SetupButton } from '../../marathon/SetupButton';
import { LocalEnd } from '../../components/EndScreen';
import { tr } from '../../i18n';
import { LudoTable } from './LudoTable';
import { COLOR_NAMES } from './geometry';
import { Button } from '../../components/ui/Button';

export function LudoLocal({ mode }: { mode: LocalMode }) {
  const vsCpu = mode === 'cpu';
  const options = vsCpu ? [1, 2, 3] : [2, 3, 4];
  // In a marathon: two players, straight to the game.
  const marathon = useMarathon();
  const [count, setCount] = useSaved<number | null>('count', marathon ? 2 : null);

  if (count === null) {
    return (
      <div className="game-area ludo-area">
        <div className="card stack center">
          <h2>{vsCpu ? t`Quanti avversari?` : t`Quanti giocatori?`}</h2>
          <div className="row">
            {options.map((n) => (
              <Button key={n} className="btn" style={{ minWidth: 64 }} onClick={() => setCount(n)}>
                {n}
              </Button>
            ))}
          </div>
          <p className="hint">
            {t`Serve un 6 per uscire, col 6 si ritira. Chi porta a casa tutte e 4 le pedine vince.`}
          </p>
        </div>
      </div>
    );
  }

  const ids = vsCpu
    ? ['tu', ...Array.from({ length: count }, (_, i) => `cpu${i + 1}`)]
    : (marathon?.seats ?? Array.from({ length: count }, (_, i) => `p${i + 1}`));
  return (
    <SaveScope key={ids.join()} name="game">
      <LudoLocalGame ids={ids} vsCpu={vsCpu} onChange={() => setCount(null)} />
    </SaveScope>
  );
}

function LudoLocalGame({ ids, vsCpu, onChange }: { ids: PlayerId[]; vsCpu: boolean; onChange: () => void }) {
  const [state, setState] = useSaved<LudoState>('state', () => ludo.setup(ids));
  const [score, setScore] = useSaved<Record<string, number>>('score', {});

  const isCpu = (id: PlayerId) => id.startsWith('cpu');
  const name = (id: PlayerId) => {
    if (id === 'tu') return t`Tu`;
    if (isCpu(id)) return ids.length > 2 ? `CPU ${id.slice(3)}` : 'CPU';
    return tr(COLOR_NAMES[state.colors[state.players.indexOf(id)]]);
  };
  const current = ludo.currentPlayer(state);

  function play(move: LudoMove, player: PlayerId) {
    const check = ludo.checkMove(state, move, player);
    if (!check.ok) return;
    const next = ludo.applyMove(state, check.move, player);
    setState(next);
    const winner = ludo.result(next)?.winners[0];
    if (winner) setScore((sc) => ({ ...sc, [winner]: (sc[winner] ?? 0) + 1 }));
  }

  useEffect(() => {
    if (!vsCpu || !current || !isCpu(current)) return;
    const delay = state.dice === null ? varyCpuPause(CPU_ROLL_MS) : DICE_ROLL_MS + varyCpuPause(LUDO.cpuChooseMs);
    const timer = setTimeout(() => play(ludoCpuMove(state), current), delay);
    return () => clearTimeout(timer);
  }, [state, current, vsCpu]);

  const done = state.winner !== null;
  return (
    <div className="game-area ludo-area">
      <div className="scoreline">
        {ids.map((id) => (
          <span key={id}>
            {name(id)}: <b>{score[id] ?? 0}</b>
          </span>
        ))}
      </div>
      <LudoTable
        state={state}
        name={name}
        controls={(id) => !isCpu(id)}
        you={vsCpu ? 'tu' : undefined}
        onMove={(m) => current && play(m, current)}
      />
      {done && (
        <LocalEnd
          result={ludo.result(state)!}
          name={name}
          you={vsCpu ? 'tu' : undefined}
          onRematch={() => setState(ludo.setup(ids))}
        />
      )}
      <SetupButton onClick={onChange}>
        {vsCpu ? t`Cambia numero di avversari` : t`Cambia numero di giocatori`}
      </SetupButton>
      {vsCpu && <p className="hint">{t`Le partite contro la CPU non assegnano punti in classifica.`}</p>}
    </div>
  );
}
