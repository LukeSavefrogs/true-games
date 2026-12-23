import { t, ph } from '@lingui/core/macro';
import {
  burraco,
  BURRACO_OPTIONS,
  burracoView,
  defaultOptions,
  type BurracoMove,
  type BurracoState,
  type GameOptions,
  type PlayerId,
} from '@veroplay/shared';
import { useEffect, useMemo, useState } from 'react';
import type { LocalMode } from '..';
import { SaveScope, useCountOnce, useSaved } from '../saveLocal';
import { LocalEnd } from '../../components/EndScreen';
import { GameOptionsForm } from '../../components/GameOptionsForm';
import { tr } from '../../i18n';
import { BurracoTable } from './BurracoTable';
import { cpuName } from './names';
import { SetupButton } from '../../marathon/SetupButton';
import { Button } from '../../components/ui/Button';

/** Alone at the table the other seats are the computer's: no choice of partner. */
const LOCAL_OPTIONS = BURRACO_OPTIONS.filter((o) => o.id !== 'pairing');

/** Training against the computer, 1 against 1 or in pairs: no points awarded. */
export function BurracoLocal(_: { mode: LocalMode }) {
  const [options, setOptions] = useSaved<GameOptions>('options', () => defaultOptions(LOCAL_OPTIONS));
  const [started, setStarted] = useSaved('started', false);

  if (!started) {
    return (
      <div className="game-area bu-area kb-area">
        <div className="card stack center">
          <h2>{t`Allenamento contro il computer`}</h2>
          <GameOptionsForm defs={LOCAL_OPTIONS} values={options} onChange={setOptions} />
          <p className="hint">
            {options.format === '2v2'
              ? t`Giochi in coppia con il computer contro altri due computer.`
              : options.format === '3'
                ? t`Giochi in tre con due computer: chi prende per primo il pozzetto da 18 resta da solo, gli altri due fanno coppia.`
                : t`Sfida a due contro il computer.`}
          </p>
          <Button className="btn primary" onClick={() => setStarted(true)}>
            {t`Inizia`}
          </Button>
        </div>
      </div>
    );
  }
  return (
    <SaveScope name="game">
      <BurracoCpuGame options={options} onChange={() => setStarted(false)} />
    </SaveScope>
  );
}

function BurracoCpuGame({ options, onChange }: { options: GameOptions; onChange: () => void }) {
  // Leaving the page now loses the game: LocalPage asks first.
  const [state, setState] = useSaved<BurracoState>('state', () => burraco.setup(['tu'], options));
  const [error, setError] = useState<string | null>(null);
  const [score, setScore] = useSaved('score', { win: 0, loss: 0 });
  const view = useMemo(() => burracoView(state, 'tu'), [state]);
  const result = burraco.result(state);

  const name = (id: PlayerId) => (id === 'tu' ? t`Tu` : cpuName(view, id));

  function play(move: BurracoMove) {
    const check = burraco.checkMove(state, move, 'tu');
    if (!check.ok) {
      setError(tr(check.error));
      return;
    }
    setError(null);
    setState(burraco.applyMove(state, check.move, 'tu'));
  }

  // Wins and losses, once per game.
  useCountOnce(!!result, () =>
    setScore((s) => (result!.winners.includes('tu') ? { ...s, win: s.win + 1 } : { ...s, loss: s.loss + 1 })),
  );

  // Moves of the computer players, the turn timer and the pause between hands.
  useEffect(() => {
    const at = burraco.deadline!(state);
    if (at === null) return;
    const timer = setTimeout(() => setState((s) => burraco.expire!(s, Date.now())), Math.max(0, at - Date.now()));
    return () => clearTimeout(timer);
  }, [state]);

  return (
    <div className="game-area bu-area kb-area">
      <div className="scoreline">
        <span>
          {t`Vinte:`} <b>{score.win}</b>
        </span>
        <span>
          {t`Perse:`} <b>{score.loss}</b>
        </span>
      </div>
      <BurracoTable view={view} name={name} canAct you="tu" onMove={play} error={error} tick={state} />
      {result && (
        <LocalEnd
          result={result}
          name={name}
          you="tu"
          onRematch={() => setState(burraco.setup(['tu'], options))}
          detail={t`Punti: ${ph({ score: view.scores.join(' – ') })}`}
        />
      )}
      <SetupButton onClick={onChange}>{t`Cambia opzioni`}</SetupButton>
      <p className="hint">{t`Le partite contro il computer non assegnano punti in classifica.`}</p>
    </div>
  );
}
