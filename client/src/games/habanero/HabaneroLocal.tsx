import type { MessageDescriptor } from '@lingui/core';
import { t, ph, msg } from '@lingui/core/macro';
import {
  defaultOptions,
  habanero,
  habaneroCpuMove,
  habaneroCpuSputa,
  habaneroView,
  HABANERO_OPTIONS,
  type GameOptions,
  type HabaneroLevel,
  type HabaneroMove,
  type HabaneroState,
  type PlayerId,
  randomItem,
} from '@veroplay/shared';
import { useEffect, useMemo, useState } from 'react';
import { HABANERO } from '../../components/cards/timing';
import { SaveScope, useCountOnce, useSaved } from '../saveLocal';
import type { LocalMode } from '..';
import { LocalEnd } from '../../components/EndScreen';
import { GameOptionsForm } from '../../components/GameOptionsForm';
import { RulesButton } from '../../components/RulesButton';
import { tr } from '../../i18n';
import { HabaneroRules } from './HabaneroRules';
import { HabaneroTable } from './HabaneroTable';
import './habanero.css';

const LEVELS: Record<HabaneroLevel, MessageDescriptor> = {
  facile: msg`Facile`,
  medio: msg`Medio`,
  difficile: msg`Difficile`,
};

/** Training against 1–3 computer players: no points awarded. */
export function HabaneroLocal(_: { mode: LocalMode }) {
  const [options, setOptions] = useSaved<GameOptions>('options', () => defaultOptions(HABANERO_OPTIONS));
  const [level, setLevel] = useSaved<HabaneroLevel>('level', 'medio');
  const [count, setCount] = useSaved<number | null>('count', null);

  if (count === null) {
    return (
      <div className="game-area hb-area">
        <div className="card stack center">
          <h2>{t`Allenamento contro il computer`}</h2>
          <GameOptionsForm defs={HABANERO_OPTIONS} values={options} onChange={setOptions} />
          <h3>{t`Difficoltà`}</h3>
          <div className="segmented">
            {(Object.keys(LEVELS) as HabaneroLevel[]).map((l) => (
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
            {t`Gioca le tue carte, poi pesca: chi pesca un Habanero senza un Bicchiere di Latte è fuori. Vince l’ultimo che resta in gioco.`}
          </p>
        </div>
      </div>
    );
  }

  const ids = ['tu', ...Array.from({ length: count }, (_, i) => `cpu${i + 1}`)];
  return (
    <SaveScope key={ids.join()} name="game">
      <HabaneroCpuGame ids={ids} level={level} options={options} />
    </SaveScope>
  );
}

interface GameProps {
  ids: PlayerId[];
  level: HabaneroLevel;
  options: GameOptions;
}

const isCpu = (id: PlayerId) => id.startsWith('cpu');
const between = ([a, b]: readonly [number, number]) => a + Math.random() * (b - a);

function HabaneroCpuGame({ ids, level, options }: GameProps) {
  // Leaving the page now loses the game: LocalPage asks first.
  const [state, setState] = useSaved<HabaneroState>('state', () => habanero.setup(ids, options));
  const [score, setScore] = useSaved('score', { win: 0, loss: 0 });
  const view = useMemo(() => habaneroView(state, 'tu'), [state]);
  const result = habanero.result(state);
  const current = habanero.currentPlayer(state);
  /** Once you're out, the computers finish the game quickly. */
  const fast = !state.alive[state.players.indexOf('tu')];

  const name = (id: PlayerId) => {
    if (id === 'tu') return t`Tu`;
    return ids.length > 2 ? t`CPU ${ph({ n: id.slice(3) })}` : t`CPU`;
  };

  function play(move: HabaneroMove, player: PlayerId) {
    setState((s) => {
      const check = habanero.checkMove(s, move, player);
      return check.ok ? habanero.applyMove(s, check.move, player) : s;
    });
  }

  // Wins and losses, once per game.
  useCountOnce(!!result, () =>
    setScore((s) => (result!.winners.includes('tu') ? { ...s, win: s.win + 1 } : { ...s, loss: s.loss + 1 })),
  );

  // The end screen waits for the last Habanero drawn to be shown.
  const [ended, setEnded] = useState(false);
  useEffect(() => {
    setEnded(false);
    if (!result) return;
    const timer = setTimeout(() => setEnded(true), HABANERO.shoutMs);
    return () => clearTimeout(timer);
  }, [!!result]);

  // Time limits: the time to answer with a Sputa, and the move timer.
  useEffect(() => {
    const at = habanero.deadline!(state);
    if (at === null) return;
    const wait = fast && state.phase === 'pending' ? Math.min(HABANERO.cpuWhenOutMs, at - Date.now()) : at - Date.now();
    const timer = setTimeout(() => setState((s) => habanero.expire!(s, Math.max(Date.now(), at))), Math.max(0, wait));
    return () => clearTimeout(timer);
  }, [state]);

  // CPU turn.
  useEffect(() => {
    if (!current || !isCpu(current)) return;
    const timer = setTimeout(
      () => play(habaneroCpuMove(state, current, level), current),
      fast ? HABANERO.cpuWhenOutMs : HABANERO.cpuMs,
    );
    return () => clearTimeout(timer);
  }, [state, current, level]);

  // The CPUs answer a card with a Sputa (decided once per card or Sputa).
  useEffect(() => {
    if (state.phase !== 'pending') return;
    const answers = state.players.filter(isCpu).flatMap((id) => {
      const move = habaneroCpuSputa(state, id, level);
      return move ? [{ id, move }] : [];
    });
    if (!answers.length) return;
    const { id, move } = randomItem(answers);
    const timer = setTimeout(
      () => play(move, id),
      fast ? HABANERO.cpuWhenOutMs / 2 : between(HABANERO.cpuSputaMs[level]),
    );
    return () => clearTimeout(timer);
  }, [state.seq, level]);

  function rematch() {
    setState(habanero.setup(ids, options));
  }

  return (
    <div className="game-area hb-area">
      <div className="scoreline">
        <span>
          {t`Vinte:`} <b>{score.win}</b>
        </span>
        <span>
          {t`Perse:`} <b>{score.loss}</b>
        </span>
        <span>{t`Difficoltà: ${ph({ level: tr(LEVELS[level]) })}`}</span>
      </div>
      <HabaneroTable view={view} name={name} canAct you="tu" onMove={(m) => play(m, 'tu')} tick={state} />
      {result && ended && <LocalEnd result={result} name={name} you="tu" onRematch={rematch} />}
      <RulesButton Rules={HabaneroRules} title="Habanero" />
      <p className="hint">{t`Le partite contro il computer non assegnano punti in classifica.`}</p>
    </div>
  );
}
