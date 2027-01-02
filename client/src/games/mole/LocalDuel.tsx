import type { MessageDescriptor } from '@lingui/core';
import { msg, ph, t } from '@lingui/core/macro';
import {
  MOLE_GAME_MS,
  moleAdvanceShared,
  moleCombo,
  moleSecondsLeft,
  moleStart,
  moleWhack,
  type GameResult,
  type MoleDifficulty,
  type MoleEvent,
  type MoleState,
} from '@veroplay/shared';
import { Timer, Zap } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Choice } from '../../components/ui/Choice';
import { playSound } from '../../audio';
import { useClockPause } from '../matchClock';
import { useHoldResult } from '../../components/heldResult';
import { LocalEnd } from '../../components/EndScreen';
import { tr } from '../../i18n';
import { useMarathon } from '../../marathon/context';
import { SetupButton } from '../../marathon/SetupButton';
import { useSaved } from '../saveLocal';
import { formatClock } from '../soloRecords';
import { gameCovered } from '../../components/dialogOpen';
import { Seats } from '../../components/Seats';
import { MoleBoard, type MoleFloat } from './MoleBoard';
import { Button } from '../../components/ui/Button';
import './mole.css';

const DIFFICULTIES: readonly MoleDifficulty[] = ['easy', 'medium', 'hard'];
const DIFFICULTY_NAMES: Record<MoleDifficulty, MessageDescriptor> = {
  easy: msg`Easy`,
  medium: msg`Medium`,
  hard: msg`Hard`,
};

/** "3, 2, 1" before the first mole, so both players are ready. */
const COUNTDOWN_MS = 3000;

/** On a computer: Q W E / A S D / Z X C for the first player, the number keys for the second. */
const KEYS: Record<string, [player: number, hole: number]> = {
  KeyQ: [0, 0],
  KeyW: [0, 1],
  KeyE: [0, 2],
  KeyA: [0, 3],
  KeyS: [0, 4],
  KeyD: [0, 5],
  KeyZ: [0, 6],
  KeyX: [0, 7],
  KeyC: [0, 8],
  Numpad7: [1, 0],
  Numpad8: [1, 1],
  Numpad9: [1, 2],
  Numpad4: [1, 3],
  Numpad5: [1, 4],
  Numpad6: [1, 5],
  Numpad1: [1, 6],
  Numpad2: [1, 7],
  Numpad3: [1, 8],
  Digit7: [1, 0],
  Digit8: [1, 1],
  Digit9: [1, 2],
  Digit4: [1, 3],
  Digit5: [1, 4],
  Digit6: [1, 5],
  Digit1: [1, 6],
  Digit2: [1, 7],
  Digit3: [1, 8],
};

/** 1 vs 1 on one device: a meadow each, the same moles for both, a minute. */
export function LocalDuel() {
  const marathon = useMarathon();
  const [level, setLevel] = useSaved<MoleDifficulty>('level', 'medium');
  // In a marathon the game starts at once, with the standard rules.
  const [playing, setPlaying] = useState(!!marathon);
  const [round, setRound] = useState(0);

  if (!playing) {
    return (
      <div className="game-area">
        <div className="card stack center mole-setup">
          <h2>{t`Two players on one device`}</h2>
          <p className="hint">{t`Each has a meadow, with the same moles: whoever scores more in 60 seconds wins.`}</p>
          <p className="hint">{t`Difficulty`}</p>
          <Choice
            label={t`Difficulty`}
            options={DIFFICULTIES.map((d) => ({ value: d, label: tr(DIFFICULTY_NAMES[d]) }))}
            value={level}
            onChange={setLevel}
          />
          <Button className="btn primary mole-start" onClick={() => setPlaying(true)}>
            {t`Start`}
          </Button>
        </div>
      </div>
    );
  }
  return (
    <DuelGame
      key={round}
      level={marathon ? 'medium' : level}
      ids={marathon?.seats ?? ['p1', 'p2']}
      onRematch={() => setRound((r) => r + 1)}
      onChange={() => setPlaying(false)}
    />
  );
}

interface GameProps {
  level: MoleDifficulty;
  ids: string[];
  onRematch: () => void;
  onChange: () => void;
}

function DuelGame({ level, ids, onRematch, onChange }: GameProps) {
  // The moles come out of a meadow nobody plays and are copied into both: the same for both players.
  const source = useRef<MoleState>(moleStart(level));
  const [states, setStates] = useState<MoleState[]>(() => [moleStart(level), moleStart(level)]);
  const current = useRef(states);
  const [countdown, setCountdown] = useState(COUNTDOWN_MS);
  // The game starts after the countdown.
  useClockPause(() => countdown > 0 || gameCovered());
  const [floats, setFloats] = useState<MoleFloat[][]>([[], []]);
  const floatId = useRef(0);
  const [showEnd, setShowEnd] = useState(false);

  const show = (next: MoleState[]) => {
    current.current = next;
    setStates(next);
  };

  const react = (player: number, e: MoleEvent) => {
    const float = (text: string, bad: boolean) => {
      const id = ++floatId.current;
      const add = (list: MoleFloat[][], f: (l: MoleFloat[]) => MoleFloat[]) =>
        list.map((l, i) => (i === player ? f(l) : l));
      setFloats((f) => add(f, (l) => [...l, { id, hole: e.hole, text, bad, seat: player }]));
      setTimeout(() => setFloats((f) => add(f, (l) => l.filter((x) => x.id !== id))), 800);
    };
    if (e.type === 'hit') {
      playSound('whack');
      if (e.kind === 'gold') playSound('match', 0, 0.6);
      float(`+${e.points}`, false);
    } else if (e.type === 'bonk') playSound('knock');
    else if (e.type === 'bunny') {
      playSound('wrong');
      float(String(e.points), true);
    }
  };
  const reactRef = useRef(react);
  reactRef.current = react;

  // One clock for both meadows, standing still while the rules are open or the tab is hidden.
  const over = states[0].over && states[1].over;
  useHoldResult(over && !showEnd);
  useEffect(() => {
    if (over) return;
    let frame = 0;
    let last = performance.now();
    let wait = COUNTDOWN_MS;
    const loop = (now: number) => {
      const dt = Math.min(now - last, 50);
      last = now;
      if (!document.hidden && !gameCovered()) {
        if (wait > 0) {
          wait = Math.max(0, wait - dt);
          setCountdown(wait);
        } else {
          const step = moleAdvanceShared(source.current, current.current, dt);
          source.current = step.source;
          const next = step.players.map((p) => p.state);
          show(next);
          if (next.every((s) => s.over)) return;
        }
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [over]);

  useEffect(() => {
    if (!over) return setShowEnd(false);
    const timer = setTimeout(() => setShowEnd(true), 500);
    return () => clearTimeout(timer);
  }, [over]);

  const whack = (player: number, hole: number) => {
    const s = current.current[player];
    if (s.over || countdown > 0 || document.hidden || gameCovered()) return;
    const { state: next, event } = moleWhack(s, hole);
    if (!event) return;
    reactRef.current(player, event);
    show(current.current.map((x, i) => (i === player ? next : x)));
  };
  const whackRef = useRef(whack);
  whackRef.current = whack;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || gameCovered()) return;
      const key = KEYS[e.code];
      if (!key) return;
      e.preventDefault();
      whackRef.current(key[0], key[1]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Seats can be swapped (in a marathon): names go with the player, not the meadow.
  const nameOf = (id: string) => (id === 'p2' ? t`Player ${ph({ n: 2 })}` : t`Player ${ph({ n: 1 })}`);
  const names = ids.map(nameOf);
  const scores = states.map((s) => s.score);
  const result: GameResult = {
    winners: scores[0] === scores[1] ? [] : [ids[scores[0] > scores[1] ? 0 : 1]],
  };
  const left = moleSecondsLeft(states[0]) ?? 0;
  const counting = countdown > 0 ? Math.ceil(countdown / 1000) : 0;

  return (
    <div className="game-area mole-area mole-local">
      <Seats
        seats={ids.map((id, i) => ({
          id,
          color: `var(--mole-s${i})`,
          value: scores[i],
          valueLabel: t`Points`,
        }))}
        name={nameOf}
      />
      <div className="mole-bar mole-local-bar">
        <div className="mole-chip" aria-label={t`Time: ${formatClock(left)}`}>
          <Timer size={17} aria-hidden />
          <b>{formatClock(left)}</b>
        </div>
        <SetupButton onClick={onChange}>{t`Change difficulty`}</SetupButton>
      </div>
      <div className="mole-timebar" aria-hidden>
        <i style={{ transform: `scaleX(${Math.max(0, 1 - states[0].ms / MOLE_GAME_MS)})` }} />
      </div>

      <div className="mole-wrap">
        <div className="mole-local-fields">
          {/* The second player's meadow comes first: on a phone it faces them, across the table. */}
          {[1, 0].map((p) => {
            const combo = moleCombo(states[p].streak);
            return (
              <section key={p} className={`mole-local-field s${p}`} aria-label={names[p]}>
                <div className={`mole-duel-player s${p}`}>
                  <span className="mole-duel-name">{names[p]}</span>
                  <span className={combo > 1 ? 'mole-local-combo on' : 'mole-local-combo'} aria-hidden>
                    <Zap size={14} /> ×{combo}
                  </span>
                  <span className="mole-duel-score" aria-label={t`Points: ${scores[p]}`}>
                    {scores[p]}
                  </span>
                </div>
                <MoleBoard
                  holes={states[p].holes}
                  floats={floats[p]}
                  onWhack={(hole) => whack(p, hole)}
                  idle={states[p].over}
                />
              </section>
            );
          })}
        </div>
        {counting > 0 && (
          <div className="mole-countdown" aria-live="polite">
            <b>{counting}</b>
          </div>
        )}
        {showEnd && (
          <LocalEnd
            result={result}
            name={nameOf}
            onRematch={onRematch}
            detail={t`${ph({ a: names[0] })}: ${ph({ x: scores[0] })} · ${ph({ b: names[1] })}: ${ph({ y: scores[1] })}`}
          />
        )}
      </div>

      <p className="hint">{t`On a computer: Q W E / A S D / Z X C for player 1, the keys 1 to 9 for player 2.`}</p>
    </div>
  );
}
