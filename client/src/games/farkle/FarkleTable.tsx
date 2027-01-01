import { plural, ph, t } from '@lingui/core/macro';
import {
  farkleCanBank,
  farkleCombos,
  farkleScore,
  farkleSelections,
  FARKLE_DICE,
  type FarkleMove,
  type FarkleView,
  type PlayerId,
} from '@veroplay/shared';
import { Dices, Flame, Landmark, PiggyBank, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { playSound, useOnIncrease } from '../../audio';
import { Seats } from '../../components/Seats';
import { TimerChip, useCountdown } from '../../components/TimerChip';
import { TurnBanner } from '../../components/TurnBanner';
import { useReportBusy } from '../../components/useEndShown';
import { FarkleCombos, formatPoints } from './FarkleCombos';
import { DieFace, useRolling, useTumble } from '../../components/dice';
import { Die } from './FarkleDice';
import { Button } from '../../components/ui/Button';
import './farkle.css';

export const farkleColor = (seat: number) => `var(--fk-${seat})`;

interface Props {
  view: FarkleView;
  name: (id: PlayerId) => string;
  /**
   * The player using this device: null for spectators, undefined when
   * several people share the device (every turn is announced).
   */
  you?: PlayerId | null;
  /** Adds "(tu)" next to your name (online, where everyone has a real name). */
  tagYou?: boolean;
  /** Players whose moves are made on this device. */
  controls: (id: PlayerId) => boolean;
  onMove: (move: FarkleMove) => void;
  /** Called with true while the dice are rolling. */
  onBusy?: (busy: boolean) => void;
  /** Changes with every new state, to restart the countdown. */
  tick: unknown;
  /** Extra line under the players (e.g. the score of local games). */
  extra?: ReactNode;
}

/** Scores, dice, the choice of the dice to set aside and the table of combinations. */
export function FarkleTable({ view, name, you, tagYou = false, controls, onMove, onBusy, tick, extra }: Props) {
  const over = view.winners !== null;
  const current = over ? null : view.players[view.turn];
  const rolling = useRolling(view.rolls);
  useReportBusy(rolling, onBusy);
  const mine = current !== null && controls(current) && !rolling;
  const turnLeft = useCountdown(view.turnLeft, tick);
  const isYou = (seat: number) => view.players[seat] === you;

  // The dice chosen, by position: cleared at every roll and turn.
  const [picks, setPicks] = useState<number[]>([]);
  useEffect(() => setPicks([]), [view.rolls, view.turn, view.phase]);

  const picking = view.phase === 'pick' && !over;
  const lastNow = view.last && view.last.at === view.rolls ? view.last : null;
  const farkled = !rolling && lastNow?.event === 'farkle';
  const tumble = useTumble(rolling, view.dice.length || FARKLE_DICE);

  const chosen = picks.map((i) => view.dice[i]);
  const score = useMemo(
    () => (picks.length ? farkleScore(chosen, view.combos) : null),
    [picks.join(), view.dice.join(), view.combos],
  );
  const available = useMemo(
    () => (picking || farkled ? farkleCombos(view.dice, view.combos) : []),
    [view.dice.join(), picking, farkled, view.combos],
  );
  // Dice that score in some group: the others are dimmed.
  const useful = useMemo(
    () => new Set(picking ? farkleSelections(view.dice, view.combos).flatMap((o) => o.picks) : []),
    [view.dice.join(), picking, view.combos],
  );
  const total = view.turnPoints + (score?.points ?? 0);
  const canBank = !!score && farkleCanBank(view, total);
  // Every die kept scores: Hot Dice, all 6 are rolled again.
  const hotDice = picks.length > 0 && picks.length === view.dice.length;
  // Dice to roll again.
  const left = hotDice ? FARKLE_DICE : view.dice.length - picks.length;
  // Your choice of the dice: the action buttons work.
  const active = mine && picking;

  // Sounds: the dice thrown, a farkle or Hot Dice once they stop, the points banked.
  useOnIncrease(view.rolls, () => playSound('dice'));
  useEffect(() => {
    if (rolling || !lastNow) return;
    if (lastNow.event === 'farkle') playSound('wrong');
    if (lastNow.event === 'hot-dice') playSound('right');
  }, [rolling, lastNow?.at, lastNow?.event]);
  useOnIncrease(
    view.banked.reduce((a, b) => a + b, 0),
    () => playSound('match'),
  );

  function toggle(i: number) {
    setPicks((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i]));
  }

  const keep = (then: 'roll' | 'bank') => score && onMove({ type: 'keep', picks, then });

  // What just happened.
  let notice: ReactNode = null;
  if (view.last && !rolling) {
    const { player, event, points } = view.last;
    const who = name(view.players[player]);
    const pts = formatPoints(points);
    if (event === 'farkle' && lastNow) {
      notice = (
        <span className="fk-bad">
          {isYou(player)
            ? t`Farkle! No combination: you lose ${ph({ p: pts })} turn points`
            : t`Farkle! ${ph({ who })} loses ${ph({ p: pts })} turn points`}
        </span>
      );
    } else if (event === 'hot-dice' && lastNow) {
      notice = (
        <span className="fk-good with-icon">
          <Flame size={16} /> {t`Hot Dice! All 6 dice scored: they are all rolled again`}
        </span>
      );
    } else if (event === 'bank' && view.phase === 'roll') {
      notice = isYou(player)
        ? t`You banked ${ph({ p: pts })} points`
        : t`${ph({ who })} banks ${ph({ p: pts })} points`;
    } else if (event === 'timeout' && view.phase === 'roll') {
      notice = points
        ? t`Time's up: ${ph({ who })} banks ${ph({ p: pts })} points`
        : t`Time's up: ${ph({ who })} loses the turn points`;
    }
  }

  let status: ReactNode;
  if (rolling) status = t`The dice are rolling…`;
  else if (over) status = null;
  else {
    const action = view.phase === 'roll' ? t`roll the dice` : t`choose the dice to set aside`;
    status =
      current === you
        ? t`Your turn: ${ph({ action })}`
        : mine
          ? t`${ph({ name: name(current!) })}: ${ph({ action })}`
          : t`${ph({ name: name(current!) })}'s turn…`;
  }

  // The dice to draw: rolling, the ones to choose from, those of a farkle.
  const shown = rolling ? tumble : picking || farkled ? view.dice : [];
  // Before a roll the tray itself is the button: tap the dice to roll them.
  const toRoll = view.phase === 'roll' && !over && !rolling;
  const canRoll = toRoll && mine;

  return (
    <div className="fk-table">
      <Seats
        seats={view.players.map((id, i) => ({
          id,
          color: farkleColor(i),
          active: i === view.turn && !over,
          value: formatPoints(view.banked[i]),
          valueLabel: t`Points`,
          tag: view.finalBy === i ? t`Target reached!` : undefined,
          progress: view.banked[i] / view.target,
        }))}
        name={name}
        you={tagYou ? you : null}
      />
      <p className="hint fk-goal">
        {view.entry
          ? t`Target: ${ph({ target: formatPoints(view.target) })} points · ${ph({ entry: formatPoints(view.entry) })} points in one turn to get on the board`
          : t`Target: ${ph({ target: formatPoints(view.target) })} points`}
      </p>
      {extra}
      {view.finalBy !== null && !over && (
        <p className="fk-final">
          {t`Final round: ${ph({ name: name(view.players[view.finalBy]) })} reached the target, the others get one last turn`}
        </p>
      )}
      {status && (
        <p className="status with-icon">
          {status}
          <TimerChip seconds={turnLeft} label={t({ message: 'Time to choose', context: 'farkle' })} />
        </p>
      )}
      <p className="fk-notice" aria-live="polite">
        {notice}
      </p>

      <div className="fk-main">
        <div
          className="fk-play turn-halo"
          style={{ ['--turn-color' as string]: current ? farkleColor(view.turn) : undefined }}
        >
          <div className="fk-kept" aria-label={t`Dice set aside`}>
            <span>
              {t`Turn points`}: <b>{formatPoints(view.turnPoints)}</b>
            </span>
            {view.kept.map((g, i) => (
              <span key={i} className="fk-group">
                {g.dice.map((v, j) => (
                  <DieFace key={j} value={v} small />
                ))}
                <small>+{formatPoints(g.points)}</small>
              </span>
            ))}
          </div>

          {/*
            Both layers share one grid cell and the hidden one keeps its room,
            so the table keeps the same height whether you roll or choose.
          */}
          <div className="fk-stage">
            <div className={`fk-layer ${toRoll ? '' : 'off'}`} aria-hidden={!toRoll} inert={!toRoll}>
              <Button
                className={`fk-tray fk-roll dice-roll ${farkled ? 'farkle' : ''} ${canRoll ? 'ready' : farkled ? '' : 'waiting'} ${shown.length ? '' : 'idle'}`}
                disabled={!canRoll}
                onClick={() => onMove({ type: 'roll' })}
                aria-label={[
                  canRoll ? t`Roll the dice` : t`The dice are waiting to be rolled`,
                  farkled ? t`Farkle: ${ph({ dice: view.dice.join(', ') })}` : '',
                ]
                  .filter(Boolean)
                  .join('. ')}
              >
                {(toRoll && shown.length ? shown : Array<number>(FARKLE_DICE).fill(1)).map((v, i) => (
                  <DieFace key={i} value={v} />
                ))}
              </Button>
              <p className={`dice-hint ${canRoll ? '' : 'off'}`} aria-hidden="true">
                {t`Tap the dice to roll them`}
              </p>
            </div>

            <div className={`fk-layer ${toRoll ? 'off' : ''}`} aria-hidden={toRoll} inert={toRoll}>
              <div className={`fk-tray ${farkled ? 'farkle' : ''}`}>
                {!toRoll &&
                  shown.map((v, i) => (
                    <Die
                      key={i}
                      value={v}
                      rolling={rolling}
                      selected={picks.includes(i)}
                      useful={useful.has(i)}
                      disabled={!mine || !picking || rolling || !useful.has(i)}
                      onToggle={() => toggle(i)}
                    />
                  ))}
              </div>

              <p className={`fk-pick ${picks.length && !score ? 'fk-bad' : ''}`}>
                {!picking || rolling || (!picks.length && !mine)
                  ? ''
                  : !picks.length
                    ? t`Tap the dice that score to set them aside`
                    : score
                      ? t`Selected: +${ph({ p: formatPoints(score.points) })} · turn: ${ph({ total: formatPoints(total) })}`
                      : t`Every die you set aside must score`}
              </p>

              {view.entry > 0 && (
                <p className={`hint with-icon fk-entry ${active && score && !canBank ? '' : 'off'}`}>
                  <Landmark size={14} />{' '}
                  {t`You need at least ${ph({ entry: formatPoints(view.entry) })} points in one turn to get on the board`}
                </p>
              )}
            </div>
          </div>
          {/* Always in place, side by side: off when it isn't your choice. */}
          <div className="fk-actions">
            <Button className="btn" disabled={!active || !score} onClick={() => keep('roll')}>
              {active && hotDice ? <Flame size={18} className="fk-hot" /> : <RotateCcw size={18} />}{' '}
              {!active ? t`Roll again` : plural(left, { one: 'Roll # die', other: 'Roll # dice' })}
            </Button>
            <Button className="btn primary" disabled={!active || !canBank} onClick={() => keep('bank')}>
              <PiggyBank size={18} /> {t`Bank`}
            </Button>
          </div>
        </div>

        <FarkleCombos set={view.combos} available={rolling ? [] : available} picked={score} />
      </div>

      <TurnBanner
        current={current}
        you={you}
        paused={rolling}
        name={name}
        color={(id) => farkleColor(view.players.indexOf(id))}
        icon={() => <Dices size={44} />}
      />
    </div>
  );
}
