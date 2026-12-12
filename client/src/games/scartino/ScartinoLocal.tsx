import {
  defaultOptions,
  scartino,
  SCARTINO_OPTIONS,
  scartinoCatchable,
  scartinoCpuMove,
  scartinoCpuTwin,
  scartinoTwins,
  scartinoView,
  type GameOptions,
  type PlayerId,
  type ScartinoMove,
  type ScartinoState,
} from '@veroplay/shared';
import { Copy, Eye, Megaphone } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { LocalMode } from '..';
import { GameOptionsForm } from '../../components/GameOptionsForm';
import { COLOR_NAMES, ColorShape } from './ScartinoCard';
import { ScartinoTable, seatColor } from './ScartinoTable';

const CPU_DELAY = 1100;
/** Con la carta gemella la CPU aspetta di più: c'è tempo per rispondere. */
const CPU_DELAY_TWIN = 1800;
/** Quanto aspetta una CPU prima di giocare una gemella. */
const CPU_TWIN_DELAY = 800;
/** Quanto aspetta una CPU prima di cogliere chi non ha detto Scartino!. */
const CPU_CATCH_DELAY = 2200;

export function ScartinoLocal({ mode }: { mode: LocalMode }) {
  const vsCpu = mode === 'cpu';
  const counts = vsCpu ? [1, 2, 3, 4, 5] : [2, 3, 4, 5, 6];
  const [count, setCount] = useState<number | null>(null);
  const [options, setOptions] = useState<GameOptions>(() => defaultOptions(SCARTINO_OPTIONS));

  if (count === null) {
    return (
      <div className="game-area sc-area">
        <div className="card stack center">
          <h2>{vsCpu ? 'Quanti avversari?' : 'Quanti giocatori?'}</h2>
          <div className="row">
            {counts.map((n) => (
              <button key={n} className="btn" style={{ minWidth: 48 }} onClick={() => setCount(n)}>
                {n}
              </button>
            ))}
          </div>
          <GameOptionsForm defs={SCARTINO_OPTIONS} values={options} onChange={setOptions} />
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
  return (
    <ScartinoLocalGame
      key={ids.join()}
      ids={ids}
      vsCpu={vsCpu}
      options={options}
      onChange={() => setCount(null)}
    />
  );
}

interface GameProps {
  ids: PlayerId[];
  vsCpu: boolean;
  options: GameOptions;
  onChange: () => void;
}

function ScartinoLocalGame({ ids, vsCpu, options, onChange }: GameProps) {
  const [state, setState] = useState<ScartinoState>(() => scartino.setup(ids, options));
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
    const delay = state.rules.twinCard ? CPU_DELAY_TWIN : CPU_DELAY;
    const t = setTimeout(() => play(scartinoCpuMove(scartinoView(state, current)), current), delay);
    return () => clearTimeout(t);
  }, [state, current, vsCpu]);

  // Una CPU con una carta gemella la gioca subito.
  useEffect(() => {
    if (!vsCpu || state.twinFrom === null || state.winner !== null) return;
    const cpu = state.players.find((id) => isCpu(id) && scartinoTwins(scartinoView(state, id)).length > 0);
    if (!cpu) return;
    const t = setTimeout(() => {
      const move = scartinoCpuTwin(scartinoView(state, cpu));
      if (move) play(move, cpu);
    }, CPU_TWIN_DELAY);
    return () => clearTimeout(t);
  }, [state, vsCpu]);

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
    setState(scartino.setup([...ids.slice(shift), ...ids.slice(0, shift)], options));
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
          key={state.seq}
          state={state}
          to={current!}
          name={name}
          onShow={() => setShownFor(current)}
          onMove={play}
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
  onMove: (move: ScartinoMove, player: PlayerId) => void;
}

/** Nasconde le carte finché il prossimo giocatore non prende il dispositivo. */
function PassScreen({ state, to, name, onShow, onMove }: PassProps) {
  /** Carta gemella: scelta di chi la gioca, poi (per i Cambia colore) del colore. */
  const [twin, setTwin] = useState<null | 'who' | { player: PlayerId; card: number }>(null);
  const [miss, setMiss] = useState<string | null>(null);
  const i = state.players.indexOf(to);
  // Chi è appena rimasto con una carta può ancora gridare prima di passare.
  const forgot = state.players.filter((id, p) => state.exposed[p] && id !== to);
  const canTwin = state.rules.twinCard && state.twinFrom !== null;
  // Il pulsante c'è per tutti: non deve rivelare chi ha la gemella.
  const twinners = canTwin ? state.players.filter((_, p) => p !== state.twinFrom) : [];

  function tryTwin(player: PlayerId) {
    const card = scartinoTwins(scartinoView(state, player))[0];
    if (card === undefined) {
      setTwin(null);
      setMiss(`${name(player)} non ha una carta gemella`);
      return;
    }
    const c = state.hands[state.players.indexOf(player)].find((x) => x.id === card)!;
    if (c.color === null) setTwin({ player, card });
    else onMove({ type: 'twin', card }, player);
  }

  return (
    <div className="card stack center sc-pass" style={{ ['--seat' as string]: seatColor(i) }}>
      <h2>Passa il dispositivo a {name(to)}</h2>
      <p className="hint">Le carte restano coperte finché {name(to)} non tocca il pulsante.</p>
      <button type="button" className="btn primary" onClick={onShow}>
        <Eye size={18} /> Sono {name(to)}: mostra le carte
      </button>
      {forgot.map((id) => (
        <button key={id} type="button" className="btn sc-call" onClick={() => onMove({ type: 'call' }, id)}>
          <Megaphone size={20} /> {name(id)}: Scartino!
        </button>
      ))}
      {twinners.length > 0 && twin === null && (
        <button type="button" className="btn sc-twin" onClick={() => { setMiss(null); setTwin('who'); }}>
          <Copy size={18} /> Gemella!
        </button>
      )}
      {twin === 'who' && (
        <div className="stack center">
          <p className="hint">Chi ha la carta gemella?</p>
          <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'center' }}>
            {twinners.map((id) => (
              <button key={id} type="button" className="btn" onClick={() => tryTwin(id)}>
                {name(id)}
              </button>
            ))}
          </div>
        </div>
      )}
      {twin !== null && twin !== 'who' && (
        <div className="sc-picker-grid">
          {COLOR_NAMES.map((n, color) => (
            <button
              key={n}
              type="button"
              className={`sc-color k${color}`}
              onClick={() => onMove({ type: 'twin', card: twin.card, color }, twin.player)}
            >
              <ColorShape color={color} size={20} /> {n}
            </button>
          ))}
        </div>
      )}
      {miss && <p className="hint">{miss}</p>}
    </div>
  );
}
