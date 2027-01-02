import { t } from '@lingui/core/macro';
import { goose, gooseCpuMove, type GooseMove, type GooseState, type PlayerId } from '@veroplay/shared';
import { useEffect, useState } from 'react';
import type { LocalMode } from '..';
import { CPU_ROLL_MS, varyCpuPause } from '../cpuTiming';
import { SaveScope, useSaved } from '../saveLocal';
import { LocalEnd } from '../../components/EndScreen';
import { useFreeTableHere } from '../../net/localPlay';
import { useHoldResult } from '../../components/heldResult';
import { useHeld } from '../../components/useEndShown';
import { tr } from '../../i18n';
import { useMarathon } from '../../marathon/context';
import { SetupButton } from '../../marathon/SetupButton';
import { COLOR_NAMES } from '../ludo/geometry';
import { GooseTable } from './GooseTable';
import { Button } from '../../components/ui/Button';

export function GooseLocal({ mode }: { mode: LocalMode }) {
  const vsCpu = mode === 'cpu';
  // In a marathon, or against the computer (one opponent): straight to the game.
  const marathon = useMarathon();
  const [count, setCount] = useSaved<number | null>('count', marathon || vsCpu ? 2 : null);

  if (count === null) {
    return (
      <div className="game-area goose-area">
        <div className="card stack center">
          <h2>{t`How many players?`}</h2>
          <div className="row">
            {[2, 3, 4].map((n) => (
              <Button key={n} className="btn" style={{ minWidth: 64 }} onClick={() => setCount(n)}>
                {n}
              </Button>
            ))}
          </div>
          <p className="hint">{t`Roll the two dice and be the first to reach square 63, with the exact number.`}</p>
        </div>
      </div>
    );
  }

  const ids = vsCpu ? ['you', 'cpu1'] : (marathon?.seats ?? Array.from({ length: count }, (_, i) => `p${i + 1}`));
  return (
    <SaveScope key={ids.join()} name="game">
      <GooseLocalGame ids={ids} vsCpu={vsCpu} onChange={vsCpu ? undefined : () => setCount(null)} />
    </SaveScope>
  );
}

function GooseLocalGame({ ids, vsCpu, onChange }: { ids: PlayerId[]; vsCpu: boolean; onChange?: () => void }) {
  useFreeTableHere();
  const [state, setState] = useSaved<GooseState>('state', () => goose.setup(ids));
  const [busy, setBusy] = useState(false);
  const [score, setScore] = useSaved<Record<string, number>>('score', {});

  const isCpu = (id: PlayerId) => id.startsWith('cpu');
  const name = (id: PlayerId) => {
    if (id === 'you') return t`You`;
    if (isCpu(id)) return 'CPU';
    return tr(COLOR_NAMES[state.players.indexOf(id)]);
  };
  const current = goose.currentPlayer(state);

  function play(move: GooseMove, player: PlayerId) {
    const check = goose.checkMove(state, move, player);
    if (!check.ok) return;
    const next = goose.applyMove(state, check.move, player);
    setState(next);
    // The move is being shown from now on (avoids a second roll before the dice start).
    setBusy(true);
    const winner = goose.result(next)?.winners[0];
    if (winner) setScore((sc) => ({ ...sc, [winner]: (sc[winner] ?? 0) + 1 }));
  }

  useEffect(() => {
    if (!vsCpu || busy || !current || !isCpu(current)) return;
    const timer = setTimeout(() => play(gooseCpuMove(), current), varyCpuPause(CPU_ROLL_MS));
    return () => clearTimeout(timer);
  }, [state, current, vsCpu, busy]);

  const done = state.winner !== null && !busy;
  // The score waits too: it would give the result away.
  const shownScore = useHeld(score, state.winner !== null && busy);
  useHoldResult(state.winner !== null && busy);
  return (
    <div className="game-area goose-area">
      <div className="scoreline">
        {ids.map((id) => (
          <span key={id}>
            {name(id)}: <b>{shownScore[id] ?? 0}</b>
          </span>
        ))}
      </div>
      <GooseTable
        state={state}
        name={name}
        controls={(id) => !isCpu(id) && !busy}
        you={vsCpu ? 'you' : undefined}
        onMove={(m) => current && !busy && play(m, current)}
        onBusy={setBusy}
      />
      {done && (
        <LocalEnd
          result={goose.result(state)!}
          name={name}
          you={vsCpu ? 'you' : undefined}
          onRematch={() => setState(goose.setup(ids))}
        />
      )}
      {onChange && <SetupButton onClick={onChange}>{t`Change number of players`}</SetupButton>}
      {vsCpu && <p className="hint">{t`Games against the CPU do not count towards the leaderboard.`}</p>}
    </div>
  );
}
