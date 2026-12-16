import type { MessageDescriptor } from '@lingui/core';
import { t, ph, msg } from '@lingui/core/macro';
import {
  defaultOptions,
  kaboo,
  KABOO_OPTIONS,
  kabooCpuLook,
  kabooCpuMove,
  kabooCpuSnap,
  kabooView,
  type GameOptions,
  type KabooLevel,
  type KabooMove,
  type KabooState,
  type PlayerId,
} from '@veroplay/shared';
import { useEffect, useMemo } from 'react';
import { TURN_GAP_MS } from './KabooFlights';
import type { LocalMode } from '..';
import { SaveScope, useSaved } from '../saveLocal';
import { LocalEnd } from '../../components/EndScreen';
import { GameOptionsForm } from '../../components/GameOptionsForm';
import { tr } from '../../i18n';
import { KabooTable } from './KabooTable';
import { SetupButton } from '../../marathon/SetupButton';

const LEVELS: Record<KabooLevel, MessageDescriptor> = { facile: msg`Facile`, medio: msg`Medio`, difficile: msg`Difficile` };
/** How long a CPU thinks before a move. */
const CPU_DELAY = 1500;
const CPU_LOOK_DELAY = 500;
/** How quick a CPU is at a quick discard, by level. */
const SNAP_DELAY: Record<KabooLevel, number> = { facile: 1300, medio: 1000, difficile: 700 };

/** Training against 1–3 computer players: no points awarded. */
export function KabooLocal(_: { mode: LocalMode }) {
  const [options, setOptions] = useSaved<GameOptions>('options', () => defaultOptions(KABOO_OPTIONS));
  const [level, setLevel] = useSaved<KabooLevel>('level', 'medio');
  const [count, setCount] = useSaved<number | null>('count', null);

  if (count === null) {
    return (
      <div className="game-area kb-area">
        <div className="card stack center">
          <h2>{t`Allenamento contro il computer`}</h2>
          <GameOptionsForm defs={KABOO_OPTIONS} values={options} onChange={setOptions} />
          <h3>{t`Difficoltà`}</h3>
          <div className="segmented">
            {(Object.keys(LEVELS) as KabooLevel[]).map((l) => (
              <button key={l} className={l === level ? 'active' : ''} onClick={() => setLevel(l)}>
                {tr(LEVELS[l])}
              </button>
            ))}
          </div>
          <h3>{t`Quanti avversari?`}</h3>
          <div className="row">
            {[1, 2, 3].map((n) => (
              <button key={n} className="btn" style={{ minWidth: 48 }} onClick={() => setCount(n)}>
                {n === 1 ? t`1 contro 1` : n}
              </button>
            ))}
          </div>
          <p className="hint">
            {t`Hai 4 carte coperte: guardane 2 all'inizio e ricordale. Cambia le carte alte con quelle basse e chiama «Change!» quando pensi di avere il totale più basso.`}
          </p>
        </div>
      </div>
    );
  }

  const ids = ['tu', ...Array.from({ length: count }, (_, i) => `cpu${i + 1}`)];
  return (
    <SaveScope key={ids.join()} name="game">
      <KabooCpuGame ids={ids} level={level} options={options} onChange={() => setCount(null)} />
    </SaveScope>
  );
}

interface GameProps {
  ids: PlayerId[];
  level: KabooLevel;
  options: GameOptions;
  onChange: () => void;
}

const isCpu = (id: PlayerId) => id.startsWith('cpu');

function KabooCpuGame({ ids, level, options, onChange }: GameProps) {
  // Leaving the page now loses the game: LocalPage asks first.
  const [state, setState] = useSaved<KabooState>('state', () => kaboo.setup(ids, options));
  const [round, setRound] = useSaved('round', 0);
  const [score, setScore] = useSaved('score', { win: 0, loss: 0 });
  const view = useMemo(() => kabooView(state, 'tu'), [state]);
  const result = kaboo.result(state);
  const current = kaboo.currentPlayer(state);

  const name = (id: PlayerId) => {
    if (id === 'tu') return t`Tu`;
    return ids.length > 2 ? t`CPU ${ph({ n: id.slice(3) })}` : t`CPU`;
  };

  function play(move: KabooMove, player: PlayerId) {
    setState((s) => {
      const check = kaboo.checkMove(s, move, player);
      return check.ok ? kaboo.applyMove(s, check.move, player) : s;
    });
  }

  // Wins and losses, once per game.
  useEffect(() => {
    if (!result) return;
    setScore((s) => (result.winners.includes('tu') ? { ...s, win: s.win + 1 } : { ...s, loss: s.loss + 1 }));
  }, [!!result]);

  // Time limits: end of the peek, of a move, of the pause on the scores.
  useEffect(() => {
    const at = kaboo.deadline!(state);
    if (at === null) return;
    const timer = setTimeout(() => setState((s) => kaboo.expire!(s, Date.now())), Math.max(0, at - Date.now()));
    return () => clearTimeout(timer);
  }, [state]);

  // The CPUs look at their cards when the hand starts.
  useEffect(() => {
    const cpu = state.players.find((id) => isCpu(id) && kabooCpuLook(state, id));
    if (!cpu) return;
    const timer = setTimeout(() => play(kabooCpuLook(state, cpu)!, cpu), CPU_LOOK_DELAY);
    return () => clearTimeout(timer);
  }, [state]);

  // CPU turn.
  useEffect(() => {
    if (!current || !isCpu(current)) return;
    // The first move of a turn waits for the previous turn's cards to settle.
    const start = state.drawn === null && state.power === null;
    const timer = setTimeout(() => play(kabooCpuMove(state, current, level), current), start ? TURN_GAP_MS : CPU_DELAY);
    return () => clearTimeout(timer);
  }, [state, current, level]);

  // Quick discards of the CPUs.
  useEffect(() => {
    if (!state.snapOpen) return;
    const snaps = state.players.filter(isCpu).flatMap((id) => {
      const move = kabooCpuSnap(state, id, level);
      return move ? [{ id, move }] : [];
    });
    if (!snaps.length) return;
    const { id, move } = snaps[Math.floor(Math.random() * snaps.length)];
    const timer = setTimeout(() => play(move, id), SNAP_DELAY[level]);
    return () => clearTimeout(timer);
  }, [state, level]);

  function rematch() {
    const r = round + 1;
    setRound(r);
    const shift = r % ids.length;
    setState(kaboo.setup([...ids.slice(shift), ...ids.slice(0, shift)], options));
  }

  return (
    <div className="game-area kb-area">
      <div className="scoreline">
        <span>{t`Vinte:`} <b>{score.win}</b></span>
        <span>{t`Perse:`} <b>{score.loss}</b></span>
        <span>{t`Difficoltà: ${ph({ level: tr(LEVELS[level]) })}`}</span>
      </div>
      <KabooTable view={view} name={name} canAct you="tu" onMove={(m) => play(m, 'tu')} tick={state} />
      {result && <LocalEnd result={result} name={name} you="tu" onRematch={rematch} />}
      <SetupButton onClick={onChange}>
        {t`Cambia opzioni`}
      </SetupButton>
      <p className="hint">{t`Le partite contro il computer non assegnano punti in classifica.`}</p>
    </div>
  );
}
