import type { MessageDescriptor } from '@lingui/core';
import { msg, ph, t } from '@lingui/core/macro';
import {
  fivedice,
  fiveDiceCpuMove,
  type FiveDiceLevel,
  type FiveDiceMove,
  type FiveDiceState,
  type PlayerId,
} from '@veroplay/shared';
import { useEffect } from 'react';
import type { LocalMode } from '..';
import { SaveScope, useSaved } from '../saveLocal';
import { LocalEnd } from '../../components/EndScreen';
import { tr } from '../../i18n';
import { SetupButton } from '../../marathon/SetupButton';
import { DICE_ROLL_MS } from '../../components/dice';
import { FiveDiceRules } from './FiveDiceRules';
import { FiveDiceTable } from './FiveDiceTable';
import './fivedice.css';

const LEVEL_NAMES: Record<FiveDiceLevel, MessageDescriptor> = {
  facile: msg`Facile`,
  media: msg`Media`,
  difficile: msg`Difficile`,
};

/** The computer waits for the dice to stop, then thinks a moment. */
const CPU_DELAY = { roll: 800, think: DICE_ROLL_MS + 1000 };

/** Against the computer only: 5 Dice has no game for several people on one device. */
export function FiveDiceLocal(_: { mode: LocalMode }) {
  const [level, setLevel] = useSaved<FiveDiceLevel>('level', 'media');
  const [players, setPlayers] = useSaved<2 | 3 | 4>('players', 2);
  const [playing, setPlaying] = useSaved('playing', false);

  if (!playing) {
    return (
      <div className="game-area">
        <div className="card stack center">
          <h2>{t`Allenamento contro il computer`}</h2>
          <div className="segmented" role="group" aria-label={t`Giocatori`}>
            {([2, 3, 4] as const).map((n) => (
              <button key={n} className={n === players ? 'active' : ''} onClick={() => setPlayers(n)}>
                {n === 2 ? t`1 contro 1` : t`Tu e ${ph({ cpus: n - 1 })} computer`}
              </button>
            ))}
          </div>
          <div className="segmented" role="group" aria-label={t`Difficoltà`}>
            {(Object.keys(LEVEL_NAMES) as FiveDiceLevel[]).map((d) => (
              <button key={d} className={d === level ? 'active' : ''} onClick={() => setLevel(d)}>
                {tr(LEVEL_NAMES[d])}
              </button>
            ))}
          </div>
          <button className="btn primary" onClick={() => setPlaying(true)}>
            {t`Inizia`}
          </button>
        </div>
      </div>
    );
  }
  const ids = ['tu', ...Array.from({ length: players - 1 }, (_, i) => `cpu${i + 1}`)];
  return (
    <SaveScope key={ids.join()} name="game">
      <FiveDiceGame ids={ids} level={level} onChange={() => setPlaying(false)} />
    </SaveScope>
  );
}

function FiveDiceGame({ ids, level, onChange }: { ids: PlayerId[]; level: FiveDiceLevel; onChange: () => void }) {
  const isCpu = (id: PlayerId) => id.startsWith('cpu');
  const name = (id: PlayerId) => (id === 'tu' ? t`Tu` : ids.length > 2 ? `CPU ${id.slice(3)}` : 'CPU');
  const seats = ids.map((id) => ({ id, name: name(id), avatar: null, frame: null }));

  const [round, setRound] = useSaved('round', 0);
  const [state, setState] = useSaved<FiveDiceState>('state', () => fivedice.setup(ids));
  const [score, setScore] = useSaved<Record<string, number>>('score', {});
  const result = fivedice.result(state);
  const current = fivedice.currentPlayer(state);

  function advance(next: FiveDiceState) {
    setState(next);
    const r = fivedice.result(next);
    if (r) {
      const keys = r.winners.length ? r.winners : ['pari'];
      setScore((s) => ({ ...s, ...Object.fromEntries(keys.map((k) => [k, (s[k] ?? 0) + 1])) }));
    }
  }

  function play(move: FiveDiceMove) {
    if (!current || isCpu(current)) return;
    const check = fivedice.checkMove(state, move, current);
    if (check.ok) advance(fivedice.applyMove(state, check.move, current));
  }

  useEffect(() => {
    if (!current || !isCpu(current)) return;
    const timer = setTimeout(
      () => advance(fivedice.applyMove(state, fiveDiceCpuMove(state, level), current)),
      state.rolls ? CPU_DELAY.think : CPU_DELAY.roll,
    );
    return () => clearTimeout(timer);
  }, [state, current, level]);

  function rematch() {
    const r = round + 1;
    setRound(r);
    // Who starts goes round the table.
    setState(fivedice.setup([...ids.slice(r % ids.length), ...ids.slice(0, r % ids.length)]));
  }

  return (
    <div className="game-area">
      {(round > 0 || Object.keys(score).length > 0) && (
        <div className="scoreline">
          {ids.map((id) => (
            <span key={id}>
              {name(id)}: <b>{score[id] ?? 0}</b>
            </span>
          ))}
        </div>
      )}
      <FiveDiceTable view={state} players={seats} you="tu" onMove={play} Rules={FiveDiceRules} />
      {result && <LocalEnd result={result} name={name} you="tu" onRematch={rematch} />}
      <SetupButton onClick={onChange}>{t`Cambia opzioni`}</SetupButton>
      <p className="hint">{t`Le partite contro il computer non assegnano punti in classifica.`}</p>
    </div>
  );
}
