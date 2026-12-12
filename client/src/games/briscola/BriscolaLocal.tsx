import {
  BRISCOLA_OPTIONS,
  briscola,
  briscolaCpuMove,
  briscolaView,
  defaultOptions,
  type BriscolaState,
  type BriscolaCard,
  type GameOptions,
  type PlayerId,
} from '@veroplay/shared';
import { Hand } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { LocalMode } from '..';
import { GameOptionsForm } from '../../components/GameOptionsForm';
import { BriscolaTable, TRICK_HOLD_MS } from './BriscolaTable';

const CPU_DELAY = 800;

export function BriscolaLocal({ mode }: { mode: LocalMode }) {
  const vsCpu = mode === 'cpu';
  const [count, setCount] = useState<number | null>(null);
  const [options, setOptions] = useState<GameOptions>(() => defaultOptions(BRISCOLA_OPTIONS));

  if (count === null) {
    return (
      <div className="game-area bc-area">
        <div className="card stack center">
          <h2>{vsCpu ? 'Quanti avversari?' : 'Quanti giocatori?'}</h2>
          <div className="row">
            {(vsCpu ? [1, 3] : [2, 4]).map((k) => (
              <button key={k} className="btn" style={{ minWidth: 64 }} onClick={() => setCount(k)}>
                {k}
              </button>
            ))}
          </div>
          <p className="hint">
            {vsCpu
              ? 'Con 3 CPU giochi in coppia con quella di fronte a te.'
              : 'In 4 si gioca a coppie: il 1° col 3°, il 2° col 4°.'}
          </p>
          <GameOptionsForm defs={BRISCOLA_OPTIONS} values={options} onChange={setOptions} />
        </div>
      </div>
    );
  }

  const ids = vsCpu
    ? ['tu', ...Array.from({ length: count }, (_, i) => `cpu${i + 1}`)]
    : Array.from({ length: count }, (_, i) => `p${i + 1}`);
  return <BriscolaLocalGame key={ids.join()} ids={ids} vsCpu={vsCpu} options={options} onChange={() => setCount(null)} />;
}

interface GameProps {
  ids: PlayerId[];
  vsCpu: boolean;
  options: GameOptions;
  onChange: () => void;
}

function BriscolaLocalGame({ ids, vsCpu, options, onChange }: GameProps) {
  const [round, setRound] = useState(0);
  const [state, setState] = useState<BriscolaState>(() => briscola.setup(ids, options));
  const [score, setScore] = useState<Record<string, number>>({});
  /** Sullo stesso dispositivo: di chi è la mano scoperta in questo momento. */
  const [revealed, setRevealed] = useState<PlayerId | null>(null);

  const isCpu = (id: PlayerId) => id.startsWith('cpu');
  const name = (id: PlayerId) => {
    if (id === 'tu') return 'Tu';
    if (isCpu(id)) {
      if (ids.length === 2) return 'CPU';
      return id === 'cpu2' ? 'Compagno' : `CPU ${id.slice(3)}`;
    }
    return `Giocatore ${id.slice(1)}`;
  };
  const current = briscola.currentPlayer(state);
  const result = briscola.result(state);

  function play(card: BriscolaCard, player: PlayerId) {
    const check = briscola.checkMove(state, { card }, player);
    if (!check.ok) return;
    const next = briscola.applyMove(state, check.move, player);
    setState(next);
    const r = briscola.result(next);
    if (r) {
      const key = r.winners.length === 0 ? 'pari' : r.winners.includes(ids[0]) ? 'a' : 'b';
      setScore((s) => ({ ...s, [key]: (s[key] ?? 0) + 1 }));
    }
  }

  useEffect(() => {
    if (!vsCpu || !current || !isCpu(current)) return;
    // Dopo una presa si aspetta che il tavolo venga raccolto.
    const delay = state.table.length === 0 && state.tricks > 0 ? TRICK_HOLD_MS + 300 : CPU_DELAY;
    const t = setTimeout(() => play(briscolaCpuMove(briscolaView(state, current)), current), delay);
    return () => clearTimeout(t);
  }, [state, current, vsCpu]);

  function rematch() {
    const r = round + 1;
    setRound(r);
    setRevealed(null);
    const shift = r % ids.length;
    setState(briscola.setup([...ids.slice(shift), ...ids.slice(0, shift)], options));
  }

  // Contro la CPU si vede sempre la propria mano; sullo stesso dispositivo quella di chi è di turno.
  const viewer = vsCpu ? 'tu' : (current ?? revealed);
  const view = briscolaView(state, viewer);
  const hidden = !vsCpu && current !== null && revealed !== current;
  const cover = hidden ? (
    <button className="btn primary bc-pass" onClick={() => setRevealed(current)}>
      <Hand size={20} /> Passa il dispositivo a {name(current)}
      <small>Tocca per vedere le carte</small>
    </button>
  ) : undefined;

  const teams = ['a', 'b'];
  const teamLabel = (t: string) => {
    const members = ids.filter((_, i) => (i % 2 === 0) === (t === 'a'));
    return members.map(name).join(' e ');
  };

  return (
    <div className="game-area bc-area">
      <div className="scoreline">
        {teams.map((t) => (
          <span key={t}>
            {teamLabel(t)}: <b>{score[t] ?? 0}</b>
          </span>
        ))}
        <span>
          Pari: <b>{score.pari ?? 0}</b>
        </span>
      </div>
      <BriscolaTable
        view={view}
        name={name}
        you={vsCpu ? 'tu' : undefined}
        canPlay={!!current && !isCpu(current) && !hidden}
        onPlay={(card) => current && play(card, current)}
        handCover={cover}
      />
      {result && (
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
