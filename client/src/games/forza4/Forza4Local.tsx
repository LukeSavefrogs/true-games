import type { MessageDescriptor } from '@lingui/core';
import { msg, ph, t } from '@lingui/core/macro';
import {
  defaultOptions,
  forza4,
  forza4CpuMove,
  FORZA4_OPTIONS,
  forza4View,
  type GameOptions,
  type Forza4State,
  type PlayerId,
} from '@veroplay/shared';
import { useEffect, useMemo } from 'react';
import { Choice } from '../../components/ui/Choice';
import type { LocalMode } from '..';
import { varyCpuPause, FORZA4 } from '../cpuTiming';
import { SaveScope, useSaved } from '../saveLocal';
import { useMarathon } from '../../marathon/context';
import { SetupButton } from '../../marathon/SetupButton';
import { LocalEnd } from '../../components/EndScreen';
import { GameOptionsForm } from '../../components/GameOptionsForm';
import { tr } from '../../i18n';
import { Forza4Table } from './Forza4Table';
import { Button } from '../../components/ui/Button';

/** How far the computer looks ahead, and how often it plays at random. */
const DIFFICULTY = {
  facile: { depth: 2, mistakes: 0.3 },
  media: { depth: 4, mistakes: 0.05 },
  difficile: { depth: 6, mistakes: 0 },
} as const;
type Difficulty = keyof typeof DIFFICULTY;
const DIFFICULTY_NAMES: Record<Difficulty, MessageDescriptor> = {
  facile: msg`Facile`,
  media: msg`Media`,
  difficile: msg`Difficile`,
};

export function Forza4Local({ mode }: { mode: LocalMode }) {
  const [options, setOptions] = useSaved<GameOptions>('options', () => defaultOptions(FORZA4_OPTIONS));
  const [difficulty, setDifficulty] = useSaved<Difficulty>('difficulty', 'media');
  // In a marathon: standard rules, straight to the game.
  const [playing, setPlaying] = useSaved('playing', !!useMarathon());
  const vsCpu = mode === 'cpu';

  if (!playing) {
    return (
      <div className="game-area">
        <div className="card stack center f4-setup">
          <h2>{vsCpu ? t`Allenamento contro il computer` : t`Partita a due sullo stesso dispositivo`}</h2>
          {vsCpu && (
            <Choice
              label={t`Difficoltà`}
              options={(Object.keys(DIFFICULTY) as Difficulty[]).map((d) => ({
                value: d,
                label: tr(DIFFICULTY_NAMES[d]),
              }))}
              value={difficulty}
              onChange={setDifficulty}
            />
          )}
          <GameOptionsForm defs={FORZA4_OPTIONS} values={options} onChange={setOptions} />
          <Button className="btn primary" onClick={() => setPlaying(true)}>
            {t`Inizia`}
          </Button>
        </div>
      </div>
    );
  }
  return (
    <SaveScope name="game">
      <Forza4Game vsCpu={vsCpu} options={options} difficulty={difficulty} onChange={() => setPlaying(false)} />
    </SaveScope>
  );
}

interface GameProps {
  vsCpu: boolean;
  options: GameOptions;
  difficulty: Difficulty;
  onChange: () => void;
}

function Forza4Game({ vsCpu, options, difficulty, onChange }: GameProps) {
  const seats = useMarathon()?.seats;
  const ids = vsCpu ? ['tu', 'cpu'] : (seats ?? ['p1', 'p2']);
  const names: Record<PlayerId, string> = vsCpu
    ? { tu: t`Tu`, cpu: 'CPU' }
    : { p1: t`Giocatore ${ph({ n: 1 })}`, p2: t`Giocatore ${ph({ n: 2 })}` };

  const [round, setRound] = useSaved('round', 0);
  const [state, setState] = useSaved<Forza4State>('state', () => forza4.setup(ids, options));
  const [score, setScore] = useSaved<Record<string, number>>('score', {});
  const view = useMemo(() => forza4View(state), [state]);
  const result = forza4.result(state);
  const current = forza4.currentPlayer(state);

  function advance(next: Forza4State) {
    setState(next);
    const r = forza4.result(next);
    if (r) {
      const key = r.winners[0] ?? 'pari';
      setScore((s) => ({ ...s, [key]: (s[key] ?? 0) + 1 }));
    }
  }

  function play(col: number) {
    if (!current || (vsCpu && current === 'cpu')) return;
    const check = forza4.checkMove(state, { col }, current);
    if (check.ok) advance(forza4.applyMove(state, check.move, current));
  }

  // The computer thinks after a short pause, so its disc can be seen falling.
  useEffect(() => {
    if (!vsCpu || current !== 'cpu') return;
    const timer = setTimeout(() => {
      const { depth, mistakes } = DIFFICULTY[difficulty];
      advance(forza4.applyMove(state, { col: forza4CpuMove(state, depth, mistakes) }, 'cpu'));
    }, varyCpuPause(FORZA4.cpuMoveMs));
    return () => clearTimeout(timer);
  }, [state, current, vsCpu, difficulty]);

  // Time limits.
  useEffect(() => {
    const at = forza4.deadline!(state);
    if (at === null) return;
    const timer = setTimeout(() => advance(forza4.expire!(state, Date.now())), Math.max(0, at - Date.now()));
    return () => clearTimeout(timer);
  }, [state]);

  function rematch() {
    const r = round + 1;
    setRound(r);
    // Who starts alternates.
    setState(forza4.setup(r % 2 ? [...ids].reverse() : ids, options));
  }

  return (
    <div className="game-area">
      <Forza4Table
        view={view}
        name={(id) => names[id]}
        you={vsCpu ? 'tu' : undefined}
        canPlay={!result && !(vsCpu && current === 'cpu')}
        onPlay={play}
        tick={state}
        extra={
          <div className="scoreline">
            {ids.map((id) => (
              <span key={id}>
                {names[id]}: <b>{score[id] ?? 0}</b>
              </span>
            ))}
            <span>
              {t`Pari`}: <b>{score.pari ?? 0}</b>
            </span>
          </div>
        }
      />
      {result && (
        <LocalEnd
          result={result}
          name={(id) => names[id]}
          you={vsCpu ? 'tu' : undefined}
          onRematch={rematch}
          detail={state.timedOut ? t`Tempo scaduto` : undefined}
        />
      )}
      <SetupButton onClick={onChange}>{t`Cambia opzioni`}</SetupButton>
      {vsCpu && <p className="hint">{t`Le partite contro il computer non assegnano punti in classifica.`}</p>}
    </div>
  );
}
