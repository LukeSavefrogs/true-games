import { ph, t } from '@lingui/core/macro';
import {
  FIVEDICE_DICE,
  FIVEDICE_LOWER,
  FIVEDICE_POINTS,
  FIVEDICE_ROLLS,
  FIVEDICE_ROUNDS,
  FIVEDICE_UPPER,
  fiveDiceExtra,
  fiveDiceFilled,
  fiveDiceScore,
  fiveDiceTotals,
  type FiveDiceBox,
  type FiveDiceMove,
  type FiveDiceState,
  type PlayerInfo,
} from '@veroplay/shared';
import { Dices, Info } from 'lucide-react';
import { Fragment, useEffect, useRef, useState, type ComponentType } from 'react';
import { playSound, useOnIncrease } from '../../audio';
import { PlayerDialog } from '../../components/PlayerDialog';
import { SeatLabel, Seats, useHostId } from '../../components/Seats';
import { RulesButton } from '../../components/RulesButton';
import { TurnBanner } from '../../components/TurnBanner';
import { tr } from '../../i18n';
import { DieFace, useRolling, useTumble } from '../../components/dice';
import { BOX_NAMES } from './boxes';
import { BoxDialog } from './BoxHelp';
import { Die } from './FiveDiceDie';
import './fivedice.css';

export const fiveDiceColor = (seat: number) => `var(--fd-p${seat})`;

type Seat = Pick<PlayerInfo, 'id' | 'name' | 'avatar' | 'frame'> & Partial<PlayerInfo>;

interface Props {
  view: FiveDiceState;
  /** The players (2 to 4), with their names and avatars. */
  players: Seat[];
  /** The player using this device: null for spectators. */
  you: string | null;
  onMove: (move: FiveDiceMove) => void;
  /** The game's rules, opened by the button under the dice. */
  Rules: ComponentType;
}

/** Header with the players, their score sheets side by side and the dice tray. */
export function FiveDiceTable({ view, players, you, onMove, Rules }: Props) {
  const over = view.winners !== null;
  const rolling = useRolling(view.thrown);
  const current = over ? null : view.players[view.turn];
  const mine = current !== null && current === you && !rolling;
  // Your column first, then the others in turn order; spectators see the seats in order.
  const mySeat = view.players.indexOf(you ?? '');
  const n = view.players.length;
  const columns = Array.from({ length: n }, (_, i) => (Math.max(0, mySeat) + i) % n);
  const nameOf = (seat: number) => players.find((p) => p.id === view.players[seat])?.name ?? '?';
  const totals = view.sheets.map((s, i) => fiveDiceTotals(s, view.extraFives[i]));

  // Locked dice, by position: yours to choose, cleared at every turn.
  const [held, setHeld] = useState<number[]>([]);
  useEffect(() => setHeld([]), [view.turn, view.winners]);
  // Others' locks come from the last roll.
  const shownHeld = (i: number) => (mine ? held.includes(i) : !!view.held[i]);

  // Whose column was tapped: faces and colors can look alike, names can't.
  const [who, setWho] = useState<number | null>(null);
  const hostId = useHostId();

  // The box shown in the help dialog.
  const [help, setHelp] = useState<FiveDiceBox | null>(null);
  const helpDialog = useRef<HTMLDialogElement>(null);
  const showHelp = (box: FiveDiceBox) => {
    setHelp(box);
    helpDialog.current?.showModal();
  };

  const tumble = useTumble(rolling, FIVEDICE_DICE);
  const dice = view.dice.length ? view.dice.map((d, i) => (rolling && !view.held[i] ? tumble[i] : d)) : null;
  const rollsLeft = FIVEDICE_ROLLS - view.rolls;
  const canRoll = mine && rollsLeft > 0 && held.length < FIVEDICE_DICE;
  const canScore = mine && view.rolls > 0;
  const extra = !rolling && view.dice.length > 0 && fiveDiceExtra(view.sheets[view.turn], view.dice);

  useOnIncrease(view.thrown, () => playSound('dice'));
  useEffect(() => {
    if (!view.last) return;
    playSound(view.last.box === 'five' && view.last.points > 0 ? 'match' : 'place');
  }, [view.sheets.map(fiveDiceFilled).join()]);

  const roll = () => canRoll && onMove({ type: 'roll', hold: view.rolls ? held : [] });
  const toggle = (i: number) => setHeld((h) => (h.includes(i) ? h.filter((x) => x !== i) : [...h, i]));
  const score = (box: FiveDiceBox) => {
    if (!canScore) return;
    setHeld([]);
    onMove({ type: 'score', box });
  };

  const round = Math.min(FIVEDICE_ROUNDS, fiveDiceFilled(view.sheets[view.turn]) + (over ? 0 : 1));

  let hint: string;
  if (over) hint = t`Partita finita`;
  else if (rolling) hint = t`I dadi rotolano…`;
  else if (!mine) hint = t`Tocca a ${ph({ name: nameOf(view.turn) })}…`;
  else if (!view.rolls) hint = t`Tocca i dadi per lanciarli`;
  else if (!rollsLeft) hint = t`Lanci finiti: tocca una casella per segnare i punti`;
  else if (held.length === FIVEDICE_DICE) hint = t`Sblocca un dado per lanciare, oppure tocca una casella`;
  else hint = t`Tocca i dadi da tenere, il vassoio per rilanciare`;

  /** Your column stands out, bigger than the others. */
  const mineClass = (seat: number) => (seat === mySeat ? 'mine' : '');

  /** One cell of the sheet: the points, or the free box (with a preview on the turn of its owner). */
  const cell = (seat: number, box: FiveDiceBox) => {
    const value = view.sheets[seat][box];
    if (value !== null) {
      const fresh = view.last?.player === seat && view.last.box === box;
      return <td className={`${fresh ? 'fresh' : ''} ${mineClass(seat)}`}>{value}</td>;
    }
    const preview = seat === view.turn && !over && view.rolls > 0 && !rolling;
    if (!preview) {
      return (
        <td className={mineClass(seat)}>
          <span className="fd-free" aria-label={t`Libera`}>
            --
          </span>
        </td>
      );
    }
    const points = fiveDiceScore(box, view.dice);
    const name = tr(BOX_NAMES[box]);
    return (
      <td className={`preview ${mineClass(seat)}`}>
        <button
          type="button"
          className={`fd-pick ${points ? '' : 'zero'}`}
          disabled={!canScore}
          onClick={() => score(box)}
          aria-label={t`Segna ${ph({ points })} punti in ${ph({ name })}`}
        >
          [ {points} ]
        </button>
      </td>
    );
  };

  const rows = (boxes: readonly FiveDiceBox[]) =>
    boxes.map((box) => (
      <tr key={box} className={box === 'three-kind' || box === 'four-kind' || box === 'chance' ? 'sum' : ''}>
        <th scope="row">
          <button
            type="button"
            className="fd-info"
            onClick={() => showHelp(box)}
            aria-label={t`Com'è fatta: ${ph({ name: tr(BOX_NAMES[box]) })}`}
          >
            {tr(BOX_NAMES[box])} <Info size={14} />
          </button>
        </th>
        {columns.map((seat) => (
          <Fragment key={seat}>{cell(seat, box)}</Fragment>
        ))}
      </tr>
    ));

  return (
    <div className="fd-table" style={{ ['--fd-me' as string]: mySeat >= 0 ? fiveDiceColor(mySeat) : undefined }}>
      <Seats
        seats={columns.map((seat) => ({
          id: view.players[seat],
          color: fiveDiceColor(seat),
          active: seat === view.turn && !over,
          value: totals[seat].total,
          valueLabel: t`Punteggio: ${ph({ total: totals[seat].total })}`,
        }))}
        name={(id) => nameOf(view.players.indexOf(id))}
        you={you}
      />
      <div className="fd-sheet-wrap">
        <table className={`fd-sheet cols-${n}`}>
          <thead>
            <tr>
              <th scope="col">{t`Combinazione`}</th>
              {columns.map((seat) => (
                <th
                  key={seat}
                  scope="col"
                  className={`${seat === view.turn && !over ? 'active' : ''} ${mineClass(seat)}`}
                  style={{ ['--c' as string]: fiveDiceColor(seat) }}
                >
                  <button
                    type="button"
                    className="fd-who"
                    onClick={() => setWho(seat)}
                    aria-label={t`Informazioni su ${ph({ name: nameOf(seat) })}`}
                  >
                    {seat === mySeat ? (
                      t`Tu`
                    ) : (
                      <SeatLabel id={view.players[seat]} name={nameOf(seat)} color={fiveDiceColor(seat)} />
                    )}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows(FIVEDICE_UPPER)}
            <tr className="bonus">
              <th scope="row">{t`Bonus (+${ph({ bonus: FIVEDICE_POINTS.upperBonus })})`}</th>
              {columns.map((seat) => (
                <td key={seat} className={mineClass(seat)}>
                  {totals[seat].bonus ? (
                    <b className="fd-got">+{totals[seat].bonus}</b>
                  ) : (
                    <>
                      {totals[seat].upper} <span className="muted fd-of">/ {FIVEDICE_POINTS.upperTarget}</span>
                    </>
                  )}
                </td>
              ))}
            </tr>
            {rows(FIVEDICE_LOWER)}
            {view.extraFives.some(Boolean) && (
              <tr className="bonus">
                <th scope="row">{t`Altri 5 Dice (+${ph({ extra: FIVEDICE_POINTS.extraFive })})`}</th>
                {columns.map((seat) => (
                  <td key={seat} className={mineClass(seat)}>
                    {totals[seat].extra ? `+${totals[seat].extra}` : ''}
                  </td>
                ))}
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">{t`TOTALE`}</th>
              {columns.map((seat) => (
                <td key={seat} className={mineClass(seat)}>
                  {totals[seat].total}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>

      <div
        className={`fd-tray dice-roll ${canRoll ? 'ready' : ''} ${current === you ? '' : 'waiting'} ${dice ? '' : 'idle'}`}
        style={{ ['--turn-color' as string]: current ? fiveDiceColor(view.turn) : undefined }}
        onClick={roll}
      >
        <p className="fd-hint" aria-live="polite">
          {hint}
        </p>
        <p className="fd-round">
          <span>
            {t`Turno`} <b>{t`${ph({ round })} / ${ph({ rounds: FIVEDICE_ROUNDS })}`}</b>
          </span>
          <span className="with-icon">
            {t`Lanci: ${ph({ rolls: view.rolls })} di ${ph({ max: FIVEDICE_ROLLS })}`}
            <span className="fd-dots" aria-hidden>
              {Array.from({ length: FIVEDICE_ROLLS }, (_, i) => (
                <i key={i} className={i < view.rolls ? 'on' : ''} />
              ))}
            </span>
          </span>
        </p>
        {extra && (
          <p className="fd-extra">{t`Un altro 5 Dice: +${ph({ extra: FIVEDICE_POINTS.extraFive })} punti, in qualunque casella lo segni`}</p>
        )}
        <div className="fd-dice">
          {dice
            ? dice.map((v, i) => (
                <Die
                  key={i}
                  value={v}
                  held={shownHeld(i)}
                  rolling={rolling}
                  canHold={mine && rollsLeft > 0}
                  onToggle={() => toggle(i)}
                />
              ))
            : Array.from({ length: FIVEDICE_DICE }, (_, i) => (
                <span key={i} className="fd-slot">
                  <span className="fd-ribbon off" aria-hidden />
                  <DieFace value={1} />
                </span>
              ))}
        </div>
        {/* The tray is the button; this one is for the keyboard and screen readers. */}
        <button type="button" className="fd-sr" disabled={!canRoll} onClick={(e) => (e.stopPropagation(), roll())}>
          {view.rolls ? t`Rilancia i dadi non bloccati` : t`Lancia i dadi`}
        </button>
      </div>

      <div className="fd-rules">
        <RulesButton Rules={Rules} title={t`5 Dice`} />
      </div>

      <BoxDialog ref={helpDialog} box={help} />
      <PlayerDialog
        player={
          who === null
            ? null
            : {
                ...players.find((p) => p.id === view.players[who]),
                name: nameOf(who),
                color: fiveDiceColor(who),
                you: who === mySeat,
                host: view.players[who] === hostId,
              }
        }
        onClose={() => setWho(null)}
      >
        {who !== null && (
          <dl>
            <dt>{t`Totale`}</dt>
            <dd>{totals[who].total}</dd>
            <dt>{t`Numeri`}</dt>
            <dd>
              {totals[who].upper} / {FIVEDICE_POINTS.upperTarget}
              {totals[who].bonus > 0 && ` (+${totals[who].bonus})`}
            </dd>
            <dt>{t`Combinazioni`}</dt>
            <dd>{totals[who].lower + totals[who].extra}</dd>
            <dt>{t`Caselle segnate`}</dt>
            <dd>
              {fiveDiceFilled(view.sheets[who])} / {FIVEDICE_ROUNDS}
            </dd>
          </dl>
        )}
      </PlayerDialog>

      <TurnBanner
        current={current}
        you={you}
        paused={rolling}
        name={(id) => nameOf(view.players.indexOf(id))}
        color={(id) => fiveDiceColor(view.players.indexOf(id))}
        icon={() => <Dices size={44} />}
      />
    </div>
  );
}
