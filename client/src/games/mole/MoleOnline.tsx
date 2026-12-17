import { ph, t } from '@lingui/core/macro';
import { moleCombo, type MoleDuelMove, type MoleDuelView, type PlayerId } from '@veroplay/shared';
import { Timer, Zap } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { OnlineGameProps } from '..';
import { playSound } from '../../audio';
import { useCountdown } from '../../components/TimerChip';
import { formatClock } from '../soloRecords';
import { dialogOpen, KEY_HOLES } from './keys';
import { MoleBoard, type MoleFloat, type ShownCritter } from './MoleBoard';
import './mole.css';

export function MoleOnline({ room, me, sendMove }: OnlineGameProps) {
  const view = room.state as MoleDuelView | null;
  if (!view) return null;
  const name = (id: PlayerId) => room.players.find((p) => p.id === id)?.name ?? '?';
  return <MoleDuel view={view} name={name} canPlay={me !== null && view.me >= 0} onMove={sendMove} />;
}

interface DuelProps {
  view: MoleDuelView;
  name: (id: PlayerId) => string;
  /** False for spectators. */
  canPlay: boolean;
  onMove: (move: MoleDuelMove) => void;
}

/** The 1 vs 1: one shared meadow, each creature to whoever hits it first. */
function MoleDuel({ view, name, canPlay, onMove }: DuelProps) {
  const startsIn = useCountdown(view.startsIn, view.startsIn > 0 ? 'countdown' : 'started');
  const left = useCountdown(view.timeLeft, view);
  const [floats, setFloats] = useState<MoleFloat[]>([]);
  const floatId = useRef(0);
  /**
   * Taps waiting for the server, by creature id: shown at once (a hit looks
   * dizzy, a first helmet hit loses the helmet) so the game feels instant.
   */
  const [pending, setPending] = useState<Record<number, 'hit' | 'bonk'>>({});
  const active = canPlay && !view.over && view.startsIn === 0;

  // Creatures whacked since the last view: points float up in the color of who scored.
  const seen = useRef(new Set<number>());
  const bonked = useRef(new Set<number>());
  const mine = useRef(new Set<number>());
  useEffect(() => {
    view.holes.forEach((c, hole) => {
      if (!c) return;
      if (c.hits > 0 && c.kind === 'helmet' && !c.dizzy && !bonked.current.has(c.id)) {
        bonked.current.add(c.id);
        if (!mine.current.has(c.id)) playSound('knock', 0, 0.5);
      }
      if (!c.dizzy || c.by === null || seen.current.has(c.id)) return;
      seen.current.add(c.id);
      const by = c.by;
      const byMe = by === view.me;
      // My hits already sounded when I tapped; the opponent's are softer.
      if (!byMe) playSound(c.kind === 'bunny' ? 'wrong' : 'whack', 0, 0.4);
      else if (c.kind === 'bunny') playSound('wrong');
      else if (!mine.current.has(c.id)) playSound('whack');
      if (byMe && c.kind === 'gold') playSound('match', 0, 0.6);
      const id = ++floatId.current;
      const text = c.points > 0 ? `+${c.points}` : String(c.points);
      setFloats((f) => [...f, { id, hole, text, bad: c.points < 0, seat: by }]);
      setTimeout(() => setFloats((f) => f.filter((x) => x.id !== id)), 800);
    });
    // Taps the server answered (or that came too late) stop being shown as pending.
    setPending((p) => {
      const ids = Object.keys(p).map(Number);
      const keep = ids.filter((id) => {
        const c = view.holes.find((h) => h?.id === id);
        return c && !c.dizzy && !(p[id] === 'bonk' && c.hits > 0);
      });
      return keep.length === ids.length ? p : Object.fromEntries(keep.map((id) => [id, p[id]]));
    });
  }, [view]);

  const whack = (hole: number) => {
    if (!active || dialogOpen()) return;
    const c = view.holes[hole];
    if (c && (c.dizzy || pending[c.id] === 'hit')) return;
    onMove({ hole, id: c?.id ?? null });
    if (!c) return;
    mine.current.add(c.id);
    if (c.kind === 'helmet' && c.hits === 0 && !pending[c.id]) {
      playSound('knock');
      setPending((p) => ({ ...p, [c.id]: 'bonk' }));
    } else {
      if (c.kind !== 'bunny') playSound('whack');
      setPending((p) => ({ ...p, [c.id]: 'hit' }));
    }
  };
  const whackRef = useRef(whack);
  whackRef.current = whack;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || dialogOpen()) return;
      const hole = KEY_HOLES[e.code];
      if (hole === undefined) return;
      e.preventDefault();
      whackRef.current(hole);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const holes: (ShownCritter | null)[] = view.holes.map((c) => {
    if (!c) return null;
    const p = pending[c.id];
    if (p === 'hit' && !c.dizzy) return { ...c, dizzy: true, by: view.me };
    if (p === 'bonk' && c.hits === 0) return { ...c, hits: 1 };
    return c;
  });
  const label = (id: PlayerId, i: number) => (i === view.me ? t`${ph({ name: name(id) })} (tu)` : name(id));
  const combo = view.me >= 0 ? moleCombo(view.streaks[view.me]) : 1;

  return (
    <div className="game-area mole-area">
      <div className="mole-duel-players">
        {view.players.map((id, i) => (
          <div key={id} className={`mole-duel-player s${i}`}>
            <span className="mole-duel-name">{label(id, i)}</span>
            <span className="mole-duel-score" aria-label={t`Punti: ${view.scores[i]}`}>
              {view.scores[i]}
            </span>
          </div>
        ))}
      </div>
      <div className="mole-bar">
        <div className="mole-chip" aria-label={t`Tempo: ${formatClock(left ?? 0)}`}>
          <Timer size={17} aria-hidden />
          <b>{formatClock(left ?? 0)}</b>
        </div>
        {view.me >= 0 && (
          <div
            className={combo > 1 ? 'mole-chip mole-combo on' : 'mole-chip mole-combo'}
            aria-label={t`Combo ×${combo}`}
          >
            <Zap size={17} aria-hidden />
            <b>×{combo}</b>
          </div>
        )}
      </div>

      <div className="mole-wrap">
        <MoleBoard holes={holes} floats={floats} onWhack={whack} idle={!active} />
        {!!startsIn && !view.over && (
          <div className="mole-countdown" aria-live="polite">
            <b>{startsIn}</b>
          </div>
        )}
      </div>

      <div className="card mole-foot">
        <p className="hint mole-hint">
          {canPlay ? t`La talpa va a chi la tocca per primo. Non colpire il coniglio!` : t`Stai guardando la partita.`}
        </p>
      </div>
    </div>
  );
}
