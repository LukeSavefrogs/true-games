import { t } from '@lingui/core/macro';
import { isSketch, type DrawPassView, type SketchView } from '@veroplay/shared';
import { Check, Hourglass } from 'lucide-react';
import { useEffect } from 'react';
import type { OnlineGameProps } from '..';
import { playSound } from '../../audio';
import { Seats } from '../../components/Seats';
import { TimerChip, useCountdown } from '../../components/TimerChip';
import { DrawPassReveal, DrawPassSummary } from './DrawPassAlbums';
import { DrawPassTurn } from './DrawPassTurn';
import { SketchGuess } from './SketchGuess';
import './drawpass.css';

const SEAT_COLORS = ['var(--x)', 'var(--o)', 'var(--ok)', 'var(--gold)', 'var(--accent)'];

export function DrawPassOnline({ room, sendMove }: OnlineGameProps) {
  const view = room.state as DrawPassView | SketchView | null;
  if (!view) return null;
  const name = (i: number) => room.players.find((p) => p.id === view.players[i])?.name ?? '?';
  if (isSketch<SketchView>(view))
    return (
      <div className={`game-area dp-area ${view.phase === 'reveal' ? '' : 'sk-area'}`}>
        <SketchGuess view={view} name={name} sendMove={sendMove} colors={SEAT_COLORS} />
      </div>
    );
  return (
    <div className="game-area dp-area">
      {view.phase === 'play' && <Playing key={`${view.id}/${view.turn}`} view={view} name={name} sendMove={sendMove} />}
      {view.phase === 'reveal' && <DrawPassReveal view={view} name={name} sendMove={sendMove} />}
      {view.phase === 'over' && <DrawPassSummary view={view} name={name} />}
    </div>
  );
}

function Playing({
  view,
  name,
  sendMove,
}: {
  view: DrawPassView;
  name: (i: number) => string;
  sendMove: (move: unknown) => void;
}) {
  useEffect(() => {
    playSound('turn');
    // The page may still be scrolled down to the button of the turn before.
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);
  const { now: turn, total: turns } = view.count;
  const ready = view.ready.filter(Boolean).length;
  const total = view.players.length;
  const working = view.me >= 0 && !view.ready[view.me];
  return (
    <>
      <p className="dp-status">
        <span>{t`Turn ${turn} of ${turns}`}</span>
        <span className="with-icon">
          <Check size={16} /> {t`Ready: ${ready}/${total}`}
        </span>
      </p>
      {working ? (
        <>
          <ReadySeats view={view} name={name} onTable />
          <DrawPassTurn view={view} sendMove={sendMove} />
        </>
      ) : (
        <Waiting view={view} name={name} />
      )}
    </>
  );
}

/** Who has sent their page, and who is still at work: in the bar, or here if asked and it has no room. */
function ReadySeats({ view, name, onTable }: { view: DrawPassView; name: (i: number) => string; onTable?: boolean }) {
  return (
    <Seats
      seats={view.players.map((id, i) => ({
        id,
        color: SEAT_COLORS[i % SEAT_COLORS.length],
        value: view.ready[i] ? (
          <Check size={16} className="dp-ready" aria-label={t`Ready`} />
        ) : (
          <Hourglass size={16} className="muted" aria-hidden />
        ),
      }))}
      name={(id) => name(view.players.indexOf(id))}
      you={view.players[view.me]}
      onTable={onTable}
    />
  );
}

/** After sending (or on a spectator screen): who is still at work. */
function Waiting({ view, name }: { view: DrawPassView; name: (i: number) => string }) {
  const seconds = useCountdown(view.timeLeft, view);
  return (
    <div className="card stack dp-turn dp-waiting">
      <div className="dp-head">
        <h2>
          {view.me >= 0
            ? t`Sent! Waiting for the others…`
            : view.turn === 0
              ? t`Everyone is writing a sentence…`
              : view.kind === 'text'
                ? t`Everyone is guessing…`
                : view.looking
                  ? t`Everyone is memorizing a drawing…`
                  : t`Everyone is drawing…`}
        </h2>
        <TimerChip seconds={seconds} label={t`Time left`} />
      </div>
      <ReadySeats view={view} name={name} />
    </div>
  );
}
