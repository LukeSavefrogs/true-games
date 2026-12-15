import type { MessageDescriptor } from '@lingui/core';
import { msg, t } from '@lingui/core/macro';
import {
  battleship,
  battleshipCpuShot,
  BATTLESHIP_OPTIONS,
  battleshipRandomPlacements,
  battleshipView,
  defaultOptions,
  type BattleshipLevel,
  type BattleshipMove,
  type BattleshipState,
  type GameOptions,
  type PlayerId,
} from '@veroplay/shared';
import { useEffect, useMemo, useState } from 'react';
import type { LocalMode } from '..';
import { LocalEnd } from '../../components/EndScreen';
import { GameOptionsForm } from '../../components/GameOptionsForm';
import { tr } from '../../i18n';
import { BattleshipTable } from './BattleshipTable';
import { useTableHere } from '../../net/localPlay';

const LEVELS: BattleshipLevel[] = ['facile', 'media', 'difficile'];
const LEVEL_NAMES: Record<BattleshipLevel, MessageDescriptor> = {
  facile: msg`facile`,
  media: msg`media`,
  difficile: msg`difficile`,
};

/** Training against the computer (only this: the fleets must stay secret, so not two on one device). */
export function BattleshipLocal(_: { mode: LocalMode }) {
  const [options, setOptions] = useState<GameOptions>(() => defaultOptions(BATTLESHIP_OPTIONS));
  const [level, setLevel] = useState<BattleshipLevel>('media');
  const [playing, setPlaying] = useState(false);

  if (!playing) {
    return (
      <div className="game-area">
        <div className="card stack center bs-setup">
          <h2>{t`Allenamento contro il computer`}</h2>
          <div className="segmented" role="group" aria-label={t`Difficoltà`}>
            {LEVELS.map((l) => (
              <button key={l} className={l === level ? 'active' : ''} onClick={() => setLevel(l)}>
                {tr(LEVEL_NAMES[l])}
              </button>
            ))}
          </div>
          <GameOptionsForm defs={BATTLESHIP_OPTIONS} values={options} onChange={setOptions} />
          <button className="btn primary" onClick={() => setPlaying(true)}>
            {t`Inizia`}
          </button>
        </div>
      </div>
    );
  }
  return <BattleshipGame options={options} level={level} onChange={() => setPlaying(false)} />;
}

const IDS = ['tu', 'cpu'];

/** A new game where the computer has already placed its fleet. */
function start(players: PlayerId[], options: GameOptions): BattleshipState {
  const s = battleship.setup(players, options);
  return battleship.applyMove(s, { place: battleshipRandomPlacements(s.land) }, 'cpu');
}

function BattleshipGame({ options, level, onChange }: { options: GameOptions; level: BattleshipLevel; onChange: () => void }) {
  // Leaving the page now loses the game: LocalPage asks first.
  useTableHere();
  const names: Record<PlayerId, string> = { tu: t`Tu`, cpu: 'CPU' };
  const [round, setRound] = useState(0);
  const [state, setState] = useState<BattleshipState>(() => start(IDS, options));
  const [score, setScore] = useState<Record<string, number>>({});
  const view = useMemo(() => battleshipView(state, 'tu'), [state]);
  const result = battleship.result(state);
  const current = battleship.currentPlayer(state);

  function advance(next: BattleshipState) {
    setState(next);
    const r = battleship.result(next);
    if (r) setScore((s) => ({ ...s, [r.winners[0]]: (s[r.winners[0]] ?? 0) + 1 }));
  }

  function send(move: BattleshipMove) {
    const check = battleship.checkMove(state, move, 'tu');
    if (check.ok) advance(battleship.applyMove(state, check.move, 'tu'));
  }

  // The computer fires after a short pause, so each shot can be followed.
  useEffect(() => {
    if (current !== 'cpu') return;
    const timer = setTimeout(() => {
      const me = state.players.indexOf('cpu');
      const cell = battleshipCpuShot(battleshipView(state, 'cpu').seas[1 - me], state.land, level);
      advance(battleship.applyMove(state, { fire: cell }, 'cpu'));
    }, 800);
    return () => clearTimeout(timer);
  }, [state, current, level]);

  // Time limits.
  useEffect(() => {
    const at = battleship.deadline!(state);
    if (at === null) return;
    const timer = setTimeout(() => advance(battleship.expire!(state, Date.now())), Math.max(0, at - Date.now()));
    return () => clearTimeout(timer);
  }, [state]);

  function rematch() {
    const r = round + 1;
    setRound(r);
    // Who fires first alternates.
    setState(start(r % 2 ? [...IDS].reverse() : IDS, options));
  }

  return (
    <div className="game-area">
      <BattleshipTable
        view={view}
        name={(id) => names[id]}
        you="tu"
        canFire={current === 'tu'}
        onFire={(cell) => send({ fire: cell })}
        onPlace={(place) => send({ place })}
        tick={state}
        extra={
          <div className="scoreline">
            {IDS.map((id) => (
              <span key={id}>
                {names[id]}: <b>{score[id] ?? 0}</b>
              </span>
            ))}
          </div>
        }
      />
      {result && <LocalEnd result={result} name={(id) => names[id]} you="tu" onRematch={rematch} />}
      <button className="btn" onClick={onChange}>
        {t`Cambia opzioni`}
      </button>
      <p className="hint">{t`Le partite contro il computer non assegnano punti in classifica.`}</p>
    </div>
  );
}
