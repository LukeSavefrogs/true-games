import type { MessageDescriptor } from '@lingui/core';
import { msg, ph, t } from '@lingui/core/macro';
import {
  dama,
  damaCpuAcceptsDraw,
  damaCpuMove,
  DAMA_OPTIONS,
  damaView,
  defaultOptions,
  type DamaSide,
  type DamaState,
  type GameOptions,
  type PlayerId,
} from '@veroplay/shared';
import { useEffect, useMemo } from 'react';
import { Choice } from '../../components/ui/Choice';
import type { LocalMode } from '..';
import { CPU_DRAW_ANSWER_MS, CPU_THINK_MS, varyCpuPause } from '../cpuTiming';
import { SaveScope, useSaved } from '../saveLocal';
import { LocalEnd } from '../../components/EndScreen';
import { GameOptionsForm } from '../../components/GameOptionsForm';
import { tr } from '../../i18n';
import { useMarathon } from '../../marathon/context';
import { SetupButton } from '../../marathon/SetupButton';
import { DamaTable, type DrawAnswer } from './DamaTable';
import { damaReplayMs } from './DamaBoard';
import { Button } from '../../components/ui/Button';

/** How far the computer looks ahead, and how often it plays at random. */
const DIFFICULTY = {
  facile: { depth: 2, mistakes: 0.25 },
  media: { depth: 4, mistakes: 0.05 },
  difficile: { depth: 7, mistakes: 0 },
} as const;
type Difficulty = keyof typeof DIFFICULTY;
const DIFFICULTY_NAMES: Record<Difficulty, MessageDescriptor> = {
  facile: msg`Facile`,
  media: msg`Media`,
  difficile: msg`Difficile`,
};

export function DamaLocal({ mode }: { mode: LocalMode }) {
  const [options, setOptions] = useSaved<GameOptions>('options', () => defaultOptions(DAMA_OPTIONS));
  const [difficulty, setDifficulty] = useSaved<Difficulty>('difficulty', 'media');
  // In a marathon: standard rules, straight to the game.
  const [playing, setPlaying] = useSaved('playing', !!useMarathon());
  const vsCpu = mode === 'cpu';

  if (!playing) {
    return (
      <div className="game-area">
        <div className="card stack center dama-setup">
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
          <GameOptionsForm defs={DAMA_OPTIONS} values={options} onChange={setOptions} />
          <Button className="btn primary" onClick={() => setPlaying(true)}>
            {t`Inizia`}
          </Button>
        </div>
      </div>
    );
  }
  return (
    <SaveScope name="game">
      <DamaGame vsCpu={vsCpu} options={options} difficulty={difficulty} onChange={() => setPlaying(false)} />
    </SaveScope>
  );
}

interface GameProps {
  vsCpu: boolean;
  options: GameOptions;
  difficulty: Difficulty;
  onChange: () => void;
}

function DamaGame({ vsCpu, options, difficulty, onChange }: GameProps) {
  const seats = useMarathon()?.seats;
  const ids = vsCpu ? ['tu', 'cpu'] : (seats ?? ['p1', 'p2']);
  const names: Record<PlayerId, string> = vsCpu
    ? { tu: t`Tu`, cpu: 'CPU' }
    : { p1: t`Giocatore ${ph({ n: 1 })}`, p2: t`Giocatore ${ph({ n: 2 })}` };

  const [round, setRound] = useSaved('round', 0);
  const [state, setState] = useSaved<DamaState>('state', () => dama.setup(ids, options));
  const [score, setScore] = useSaved<Record<string, number>>('score', {});
  const view = useMemo(() => damaView(state), [state]);
  const result = dama.result(state);
  const current = dama.currentPlayer(state);
  const cpuSide = state.players.indexOf('cpu') as DamaSide | -1;

  function advance(next: DamaState) {
    setState(next);
    const r = dama.result(next);
    if (r) {
      const key = r.winners[0] ?? 'pari';
      setScore((s) => ({ ...s, [key]: (s[key] ?? 0) + 1 }));
    }
  }

  function play(path: number[]) {
    if (!current || (vsCpu && current === 'cpu')) return;
    const check = dama.checkMove(state, { path }, current);
    if (check.ok) advance(dama.applyMove(state, check.move, current));
  }

  function draw(answer: DrawAnswer, side: DamaSide) {
    const player = state.players[side];
    const check = dama.checkMove(state, { draw: answer }, player);
    if (check.ok) advance(dama.applyMove(state, check.move, player));
  }

  // The computer thinks after a short pause, once the last move has been replayed.
  useEffect(() => {
    if (!vsCpu || current !== 'cpu') return;
    const timer = setTimeout(() => {
      const { depth, mistakes } = DIFFICULTY[difficulty];
      advance(dama.applyMove(state, { path: damaCpuMove(state, depth, mistakes) }, 'cpu'));
    }, damaReplayMs(state.last) + varyCpuPause(CPU_THINK_MS));
    return () => clearTimeout(timer);
  }, [state, current, vsCpu, difficulty]);

  // The computer answers a draw offer after a moment: yes if it isn't ahead.
  useEffect(() => {
    if (!vsCpu || cpuSide < 0 || state.drawOffer === null || state.drawOffer === cpuSide || result) return;
    const timer = setTimeout(() => {
      const answer = damaCpuAcceptsDraw(state, cpuSide as DamaSide) ? 'accept' : 'decline';
      advance(dama.applyMove(state, { draw: answer }, 'cpu'));
    }, varyCpuPause(CPU_DRAW_ANSWER_MS));
    return () => clearTimeout(timer);
  }, [state, vsCpu, cpuSide, result]);

  // Time limits.
  useEffect(() => {
    const at = dama.deadline!(state);
    if (at === null) return;
    const timer = setTimeout(() => advance(dama.expire!(state, Date.now())), Math.max(0, at - Date.now()));
    return () => clearTimeout(timer);
  }, [state]);

  function rematch() {
    const r = round + 1;
    setRound(r);
    // The colors swap: white starts.
    setState(dama.setup(r % 2 ? [...ids].reverse() : ids, options));
  }

  return (
    <div className="game-area">
      <DamaTable
        view={view}
        name={(id) => names[id]}
        you={vsCpu ? 'tu' : undefined}
        canPlay={!result && !(vsCpu && current === 'cpu')}
        onPlay={play}
        onDraw={draw}
        cpu={vsCpu ? 'cpu' : undefined}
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
        <LocalEnd result={result} name={(id) => names[id]} you={vsCpu ? 'tu' : undefined} onRematch={rematch} />
      )}
      <SetupButton onClick={onChange}>{t`Cambia opzioni`}</SetupButton>
      {vsCpu && <p className="hint">{t`Le partite contro il computer non assegnano punti in classifica.`}</p>}
    </div>
  );
}
