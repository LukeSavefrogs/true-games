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
import { useEndShown, useHeld } from '../../components/useEndShown';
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
          <h2>{vsCpu ? t`How many opponents?` : t`How many players?`}</h2>
          <div className="row">
            {options.map((n) => (
              <Button key={n} className="btn" style={{ minWidth: 64 }} onClick={() => setCount(n)}>
                {n}
              </Button>
            ))}
          </div>
          <p className="hint">
            {t`You need a 6 to leave the base, and a 6 rolls again. The first to bring all 4 pawns home wins.`}
          </p>
        </div>
      </div>
    );
  }

  const ids = vsCpu
    ? ['you', ...Array.from({ length: count }, (_, i) => `cpu${i + 1}`)]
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
    if (id === 'you') return t`You`;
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

  const { shown: done, onBusy } = useEndShown(state.winner !== null);
  // The score waits too: it would give the result away.
  const shownScore = useHeld(score, state.winner !== null && !done);
  return (
    <div className="game-area ludo-area">
      <div className="scoreline">
        {ids.map((id) => (
          <span key={id}>
            {name(id)}: <b>{shownScore[id] ?? 0}</b>
          </span>
        ))}
      </div>
      <LudoTable
        state={state}
        name={name}
        controls={(id) => !isCpu(id)}
        you={vsCpu ? 'you' : undefined}
        onMove={(m) => current && play(m, current)}
        onBusy={onBusy}
      />
      {done && (
        <LocalEnd
          result={ludo.result(state)!}
          name={name}
          you={vsCpu ? 'you' : undefined}
          onRematch={() => setState(ludo.setup(ids))}
        />
      )}
      <SetupButton onClick={onChange}>
        {vsCpu ? t`Change number of opponents` : t`Change number of players`}
      </SetupButton>
      {vsCpu && <p className="hint">{t`Games against the CPU do not count towards the leaderboard.`}</p>}
    </div>
  );
}
