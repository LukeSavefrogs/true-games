import { ph, plural, t } from '@lingui/core/macro';
import { BATTLESHIP_MAP_NAMES, type BattleshipPlacement, type BattleshipView, type PlayerId } from '@veroplay/shared';
import { Anchor } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { playSound } from '../../audio';
import { TimerChip, useCountdown } from '../../components/TimerChip';
import { TurnBanner } from '../../components/TurnBanner';
import { tr } from '../../i18n';
import { FleetPlacement } from './FleetPlacement';
import { Afloat, cellName, SeaGrid } from './SeaGrid';
import './battleship.css';

const COLORS = ['var(--bs-0)', 'var(--bs-1)'];

interface Props {
  view: BattleshipView;
  name: (id: PlayerId) => string;
  /** The player using this device, null for spectators. */
  you: PlayerId | null;
  /** Adds "(tu)" next to your name (online, where everyone has a real name). */
  tagYou?: boolean;
  /** You can fire now (your turn, nothing pending). */
  canFire: boolean;
  onFire: (cell: number) => void;
  onPlace: (placements: BattleshipPlacement[]) => void;
  /** Changes with every new state, to restart the countdown. */
  tick: unknown;
  extra?: ReactNode;
}

/** Placement, then the two seas: the enemy one to fire at and your fleet. */
export function BattleshipTable({ view, name, you, tagYou = false, canFire, onFire, onPlace, tick, extra }: Props) {
  const me = you ? view.players.indexOf(you) : -1;
  const over = view.winner !== null;
  const current = over || view.placing ? null : view.players[view.turn];
  const timeLeft = useCountdown(view.timeLeft, tick);
  useShotSound(view);
  const label = (id: PlayerId) => (tagYou && id === you ? t`${ph({ name: name(id) })} (tu)` : name(id));

  const players = (
    <div className="scoreline">
      {view.players.map((id, i) => (
        <span key={id} className={`with-icon ${id === current ? 'active' : ''}`}>
          <Anchor size={16} color={COLORS[i]} /> {label(id)}
        </span>
      ))}
    </div>
  );
  const mapLine = <p className="hint">{t`Mappa: ${ph({ map: tr(BATTLESHIP_MAP_NAMES[view.map]) })}`}</p>;

  if (view.placing) {
    const mine = me >= 0 && !view.seas[me].ready;
    const waiting = view.players.filter((_, i) => !view.seas[i].ready && i !== me);
    return (
      <>
        {players}
        {extra}
        {mapLine}
        <TimerChip seconds={timeLeft} label={t`Tempo per schierare la flotta`} />
        {mine ? (
          <FleetPlacement land={view.land} onDone={onPlace} />
        ) : (
          <p className="status">
            {waiting.length === 1
              ? t`${ph({ name: name(waiting[0]) })} sta schierando la flotta…`
              : t`I giocatori stanno schierando la flotta…`}
          </p>
        )}
      </>
    );
  }

  // Your opponent's sea first (where you fire), then yours; spectators see both players' seas.
  const target = me >= 0 ? 1 - me : 1;
  const own = 1 - target;
  const last = view.last;
  let notice = '';
  if (last) {
    const shooter = name(view.players[last.by]);
    const where = cellName(last.cell);
    const what =
      last.sunk === 0
        ? t`Colpita e affondata!`
        : last.sunk
          ? plural(last.sunk, {
              one: 'Colpita e affondata! (nave da # casella)',
              other: 'Colpita e affondata! (nave da # caselle)',
            })
          : last.hit
            ? t`Colpito!`
            : t`Acqua.`;
    notice = last.auto
      ? t`Tempo scaduto: ${ph({ name: shooter })} spara a caso in ${ph({ where })}. ${ph({ what })}`
      : t`${ph({ name: shooter })} spara in ${ph({ where })}: ${ph({ what })}`;
  }

  return (
    <>
      {players}
      {extra}
      {!over && (
        <p className="status with-icon">
          {current === you ? t`Tocca a te: spara!` : t`Tocca a ${ph({ name: name(current!) })}`}
          <TimerChip seconds={timeLeft} label={t`Tempo per il tiro`} />
        </p>
      )}
      <p className="bs-notice" aria-live="polite">
        {notice}
      </p>
      <div className="bs-seas">
        <section className="bs-sea">
          <h3>{me >= 0 ? t`Mare avversario` : t`Mare di ${ph({ name: name(view.players[target]) })}`}</h3>
          <SeaGrid
            land={view.land}
            ships={view.seas[target].ships}
            shots={view.seas[target].shots}
            last={last?.by === own ? last.cell : null}
            onCell={canFire ? onFire : undefined}
            canTap={(c) => !view.land[c] && !view.seas[target].shots.some((s) => s.cell === c)}
            label={t`Mare avversario`}
            tone="attack"
            halo={current === view.players[own] ? COLORS[own] : undefined}
          />
          <Afloat sea={view.seas[target]} />
        </section>
        <section className="bs-sea">
          <h3>{me >= 0 ? t`La tua flotta` : t`Mare di ${ph({ name: name(view.players[own]) })}`}</h3>
          <SeaGrid
            land={view.land}
            ships={view.seas[own].ships}
            shots={view.seas[own].shots}
            last={last?.by === target ? last.cell : null}
            label={me >= 0 ? t`La tua flotta` : t`Mare di ${ph({ name: name(view.players[own]) })}`}
            halo={current === view.players[target] ? COLORS[target] : undefined}
            small={me >= 0}
          />
          <Afloat sea={view.seas[own]} />
        </section>
      </div>
      {mapLine}
      <TurnBanner
        current={current}
        you={you}
        name={name}
        color={(id) => COLORS[view.players.indexOf(id)]}
        icon={(id) => <Anchor size={40} color={COLORS[view.players.indexOf(id)]} />}
      />
    </>
  );
}

/**
 * Splash, blast or long explosion for every new shot (not the ones already
 * fired when the table opens, e.g. joining as a spectator).
 */
function useShotSound(view: BattleshipView) {
  const fired = view.seas[0].shots.length + view.seas[1].shots.length;
  const heard = useRef(fired);
  useEffect(() => {
    if (fired <= heard.current) {
      heard.current = fired;
      return;
    }
    heard.current = fired;
    const last = view.last;
    if (last) playSound(last.sunk !== null ? 'sunk' : last.hit ? 'hit' : 'splash');
  }, [fired, view.last]);
}
