import { ph, t } from '@lingui/core/macro';
import type { DrawPassView } from '@veroplay/shared';
import { Check, Hourglass } from 'lucide-react';
import { useEffect } from 'react';
import type { OnlineGameProps } from '..';
import { playSound } from '../../audio';
import { TimerChip, useCountdown } from '../../components/TimerChip';
import { DrawPassReveal, DrawPassSummary } from './DrawPassAlbums';
import { DrawPassTurn } from './DrawPassTurn';
import './drawpass.css';

export function DrawPassOnline({ room, sendMove }: OnlineGameProps) {
  const view = room.state as DrawPassView | null;
  if (!view) return null;
  const name = (i: number) => room.players.find((p) => p.id === view.players[i])?.name ?? '?';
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
        <span>{t`Turno ${turn} di ${turns}`}</span>
        <span className="with-icon">
          <Check size={16} /> {t`Pronti: ${ready}/${total}`}
        </span>
      </p>
      {working ? <DrawPassTurn view={view} sendMove={sendMove} /> : <Waiting view={view} name={name} />}
    </>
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
            ? t`Inviato! Aspettiamo gli altri…`
            : view.turn === 0
              ? t`Tutti scrivono una frase…`
              : view.kind === 'text'
                ? t`Tutti indovinano…`
                : t`Tutti disegnano…`}
        </h2>
        <TimerChip seconds={seconds} label={t`Tempo rimasto`} />
      </div>
      <ul className="dp-players">
        {view.players.map((id, i) => (
          <li key={id} className={view.ready[i] ? 'ready' : ''}>
            {view.ready[i] ? <Check size={16} aria-label={t`Pronto`} /> : <Hourglass size={16} aria-hidden />}
            {i === view.me ? t`${ph({ name: name(i) })} (tu)` : name(i)}
          </li>
        ))}
      </ul>
    </div>
  );
}
