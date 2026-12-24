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
          <h2>{t`Practice against the computer`}</h2>
          <GameOptionsForm defs={LOCAL_OPTIONS} values={options} onChange={setOptions} />
          <p className="hint">
            {options.format === '2v2'
              ? t`You play in a pair with the computer against two other computers.`
              : options.format === '3'
                ? t`You play in three with two computers: whoever takes the 18-card pozzetto first stays alone, the other two pair up.`
                : t`One-on-one against the computer.`}
          </p>
          <Button className="btn primary" onClick={() => setStarted(true)}>
            {t`Start`}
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
  const [state, setState] = useSaved<BurracoState>('state', () => burraco.setup(['you'], options));
  const [error, setError] = useState<string | null>(null);
  const [score, setScore] = useSaved('score', { win: 0, loss: 0 });
  const view = useMemo(() => burracoView(state, 'you'), [state]);
  const result = burraco.result(state);

  const name = (id: PlayerId) => (id === 'you' ? t`You` : cpuName(view, id));

  function play(move: BurracoMove) {
    const check = burraco.checkMove(state, move, 'you');
    if (!check.ok) {
      setError(tr(check.error));
      return;
    }
    setError(null);
    setState(burraco.applyMove(state, check.move, 'you'));
  }

  // Wins and losses, once per game.
  useCountOnce(!!result, () =>
    setScore((s) => (result!.winners.includes('you') ? { ...s, win: s.win + 1 } : { ...s, loss: s.loss + 1 })),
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
          {t`Won:`} <b>{score.win}</b>
        </span>
        <span>
          {t`Lost:`} <b>{score.loss}</b>
        </span>
      </div>
      <BurracoTable view={view} name={name} canAct you="you" onMove={play} error={error} tick={state} />
      {result && (
        <LocalEnd
          result={result}
          name={name}
          you="you"
          onRematch={() => setState(burraco.setup(['you'], options))}
          detail={t`Points: ${ph({ score: view.scores.join(' – ') })}`}
        />
      )}
      <SetupButton onClick={onChange}>{t`Change options`}</SetupButton>
      <p className="hint">{t`Games against the computer don't award leaderboard points.`}</p>
    </div>
  );
}
