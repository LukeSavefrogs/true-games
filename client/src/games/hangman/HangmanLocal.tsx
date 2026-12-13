import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import {
  defaultOptions,
  hangman,
  HANGMAN_CPU_OPTIONS,
  hangmanView,
  type GameOptions,
  type HangmanState,
} from '@veroplay/shared';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import type { LocalMode } from '..';
import { GameOptionsForm } from '../../components/GameOptionsForm';
import { getLang } from '../../i18n';
import { OutcomeTitle } from '../../components/OutcomeTitle';
import { HangmanTable } from './HangmanTable';

/** The computer is the one who writes the word. */
const IDS = ['cpu', 'tu'];

/** Against the computer: it picks a random word from the dictionary, you guess it. */
export function HangmanLocal(_: { mode: LocalMode }) {
  const [options, setOptions] = useState<GameOptions>(() => ({
    ...defaultOptions(HANGMAN_CPU_OPTIONS),
    // Words in the player's language, unless they choose another one.
    lang: getLang(),
  }));
  const [playing, setPlaying] = useState(false);

  if (!playing) {
    return (
      <div className="game-area">
        <div className="card stack center hm-setup">
          <h2>{t`Allenamento contro il computer`}</h2>
          <p className="hint">{t`Il computer sceglie una parola a caso: indovinala prima di sbagliare 6 lettere.`}</p>
          <GameOptionsForm defs={HANGMAN_CPU_OPTIONS} values={options} onChange={setOptions} />
          <button className="btn primary" onClick={() => setPlaying(true)}>
            {t`Inizia`}
          </button>
        </div>
      </div>
    );
  }
  return <HangmanCpuGame options={options} onChange={() => setPlaying(false)} />;
}

function newGame(options: GameOptions): HangmanState {
  const s = hangman.setup(IDS, { ...options, mode: 'custom' });
  return hangman.applyMove(s, { random: true }, 'cpu');
}

function HangmanCpuGame({ options, onChange }: { options: GameOptions; onChange: () => void }) {
  const [state, setState] = useState(() => newGame(options));
  const [score, setScore] = useState({ win: 0, loss: 0 });
  const view = useMemo(() => hangmanView(state, 'tu'), [state]);

  function advance(next: HangmanState) {
    setState(next);
    const r = hangman.result(next);
    if (r) setScore((s) => (r.winners.includes('tu') ? { ...s, win: s.win + 1 } : { ...s, loss: s.loss + 1 }));
  }

  const play = useCallback(
    (letter: string) => {
      const check = hangman.checkMove(state, { letter }, 'tu');
      if (check.ok) advance(hangman.applyMove(state, check.move, 'tu'));
    },
    [state],
  );

  // Time limits.
  useEffect(() => {
    const at = hangman.deadline!(state);
    if (at === null) return;
    const timer = setTimeout(() => advance(hangman.expire!(state, Date.now())), Math.max(0, at - Date.now()));
    return () => clearTimeout(timer);
  }, [state]);

  const over = view.phase === 'over';
  const won = view.winners?.includes(1) ?? false;

  return (
    <div className="game-area">
      <div className="scoreline">
        <span>
          {t`Vinte:`} <b>{score.win}</b>
        </span>
        <span>
          {t`Perse:`} <b>{score.loss}</b>
        </span>
      </div>
      <HangmanTable view={view} board={view.boards[0]} canPlay={!over} onLetter={play} tick={state} />
      {over && (
        <div className="card stack center hm-end">
          <OutcomeTitle outcome={won ? 'win' : 'loss'}>
            {won ? t`Hai indovinato la parola` : view.timedOut ? t`Tempo scaduto` : t`Impiccato!`}
          </OutcomeTitle>
          <p>
            <Trans>La parola era <b>{view.word}</b></Trans>
          </p>
          <button className="btn primary" onClick={() => setState(newGame(options))}>
            {t`Rivincita`}
          </button>
          <Link to="/" className="btn">
            {t`Torna ai giochi`}
          </Link>
        </div>
      )}
      <button className="btn" onClick={onChange}>
        {t`Cambia opzioni`}
      </button>
      <p className="hint">{t`Le partite contro il computer non assegnano punti in classifica.`}</p>
    </div>
  );
}
