import {
  scartino,
  scartinoCatchable,
  scartinoCpuMove,
  scartinoView,
  type PlayerId,
  type ScartinoMove,
  type ScartinoState,
} from '@veroplay/shared';
import { Eye, Megaphone } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { LocalMode } from '..';
import { ScartinoTable, seatColor } from './ScartinoTable';

const CPU_DELAY = 1100;
/** Quanto aspetta una CPU prima di cogliere chi non ha detto Scartino!. */
const CPU_CATCH_DELAY = 2200;

export function ScartinoLocal({ mode }: { mode: LocalMode }) {
  const vsCpu = mode === 'cpu';
  const options = vsCpu ? [1, 2, 3, 4, 5] : [2, 3, 4, 5, 6];
  const [count, setCount] = useState<number | null>(null);

  if (count === null) {
    return (
      <div className="game-area sc-area">
        <div className="card stack center">
          <h2>{vsCpu ? 'Quanti avversari?' : 'Quanti giocatori?'}</h2>
          <div className="row">
            {options.map((n) => (
              <button key={n} className="btn" style={{ minWidth: 48 }} onClick={() => setCount(n)}>
                {n}
              </button>
            ))}
          </div>
          <p className="hint">
            Scarta una carta dello stesso colore o simbolo. Quando ti resta una carta grida «Scartino!», o chi ti coglie
            ti fa pescare 2 carte. Chi finisce le carte vince.
          </p>
        </div>
      </div>
    );
  }

  const ids = vsCpu
    ? ['tu', ...Array.from({ length: count }, (_, i) => `cpu${i + 1}`)]
    : Array.from({ length: count }, (_, i) => `p${i + 1}`);
  return <ScartinoLocalGame key={ids.join()} ids={ids} vsCpu={vsCpu} onChange={() => setCount(null)} />;
}

function ScartinoLocalGame({ ids, vsCpu, onChange }: { ids: PlayerId[]; vsCpu: boolean; onChange: () => void }) {
  const [state, setState] = useState<ScartinoState>(() => scartino.setup(ids));
  const [score, setScore] = useState<Record<string, number>>({});
  const [round, setRound] = useState(0);
  /** Sullo stesso dispositivo: per chi è stata scoperta la mano. */
  const [shownFor, setShownFor] = useState<PlayerId | null>(null);

  const isCpu = (id: PlayerId) => id.startsWith('cpu');
  const name = (id: PlayerId) => {
    if (id === 'tu') return 'Tu';
    if (isCpu(id)) return ids.length > 2 ? `CPU ${id.slice(3)}` : 'CPU';
    return `Giocatore ${id.slice(1)}`;
  };
  const current = scartino.currentPlayer(state);

  function play(move: ScartinoMove, player: PlayerId) {
    setState((s) => {
      const check = scartino.checkMove(s, move, player);
      return check.ok ? scartino.applyMove(s, check.move, player) : s;
    });
  }

  // Punteggio a fine mano.
  const winner = state.winner;
  useEffect(() => {
    if (winner === null) return;
    const id = state.players[winner];
    setScore((sc) => ({ ...sc, [id]: (sc[id] ?? 0) + 1 }));
  }, [winner, state.players]);

  // Turno della CPU.
  useEffect(() => {
    if (!vsCpu || !current || !isCpu(current)) return;
    const t = setTimeout(() => play(scartinoCpuMove(scartinoView(state, current)), current), CPU_DELAY);
    return () => clearTimeout(t);
  }, [state, current, vsCpu]);

  // Una CPU coglie chi si è scordato di dire Scartino!.
  const stateRef = useRef(state);
  stateRef.current = state;
  const youExposed = vsCpu && state.exposed[state.players.indexOf('tu')];
  useEffect(() => {
    if (!youExposed) return;
    const t = setTimeout(() => {
      const s = stateRef.current;
      const cpus = s.players.filter(isCpu);
      const cpu = cpus[Math.floor(Math.random() * cpus.length)];
      const target = scartinoCatchable(scartinoView(s, cpu));
      if (target !== null) play({ type: 'catch', target }, cpu);
    }, CPU_CATCH_DELAY);
    return () => clearTimeout(t);
  }, [youExposed]);

  function rematch() {
    const r = round + 1;
    setRound(r);
    const shift = r % ids.length;
    setState(scartino.setup([...ids.slice(shift), ...ids.slice(0, shift)]));
    setShownFor(null);
  }

  // Chi guarda lo schermo: "tu" contro la CPU, altrimenti chi è di turno.
  const viewer = vsCpu ? 'tu' : (current ?? shownFor);
  const hidden = !vsCpu && current !== null && shownFor !== current;
  const view = scartinoView(state, hidden ? null : viewer);

  return (
    <div className="game-area sc-area">
      <div className="scoreline">
        {ids.map((id) => (
          <span key={id}>
            {name(id)}: <b>{score[id] ?? 0}</b>
          </span>
        ))}
      </div>

      {hidden ? (
        <PassScreen
          state={state}
          to={current!}
          name={name}
          onShow={() => setShownFor(current)}
          onCall={(id) => play({ type: 'call' }, id)}
        />
      ) : (
        <ScartinoTable
          view={view}
          name={name}
          canAct={vsCpu ? true : state.winner === null}
          you={vsCpu ? 'tu' : undefined}
          onMove={(m) => viewer && play(m, viewer)}
        />
      )}

      {state.winner !== null && (
        <button className="btn primary" onClick={rematch}>
          Rivincita
        </button>
      )}
      <button className="btn" onClick={onChange}>
        {vsCpu ? 'Cambia numero di avversari' : 'Cambia numero di giocatori'}
      </button>
      {vsCpu && <p className="hint">Le partite contro la CPU non assegnano punti in classifica.</p>}
    </div>
  );
}

interface PassProps {
  state: ScartinoState;
  to: PlayerId;
  name: (id: PlayerId) => string;
  onShow: () => void;
  onCall: (id: PlayerId) => void;
}

/** Nasconde le carte finché il prossimo giocatore non prende il dispositivo. */
function PassScreen({ state, to, name, onShow, onCall }: PassProps) {
  const i = state.players.indexOf(to);
  // Chi è appena rimasto con una carta può ancora gridare prima di passare.
  const forgot = state.players.filter((id, p) => state.exposed[p] && id !== to);
  return (
    <div className="card stack center sc-pass" style={{ ['--seat' as string]: seatColor(i) }}>
      <h2>Passa il dispositivo a {name(to)}</h2>
      <p className="hint">Le carte restano coperte finché {name(to)} non tocca il pulsante.</p>
      <button type="button" className="btn primary" onClick={onShow}>
        <Eye size={18} /> Sono {name(to)}: mostra le carte
      </button>
      {forgot.map((id) => (
        <button key={id} type="button" className="btn sc-call" onClick={() => onCall(id)}>
          <Megaphone size={20} /> {name(id)}: Scartino!
        </button>
      ))}
    </div>
  );
}
