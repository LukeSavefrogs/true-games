import { t, ph } from '@lingui/core/macro';
import { teamOf, type BriscolaView, type BriscolaCard, type PlayerId } from '@veroplay/shared';
import { Hand, Layers, PartyPopper, Spade } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { BRISCOLA } from '../../components/cards/timing';
import { useTurnGap } from '../../components/cards/useTurnGap';
import { CardMotion } from '../../components/cards/CardMotion';
import { TurnBanner } from '../../components/TurnBanner';
import { MatchBar, MatchDialog, type MatchSide } from '../../components/cards/match';
import { listNames, tr } from '../../i18n';
import { CardBack, cardKey, PlayingCard, SUIT_NAMES, SuitIcon } from './cards';

export const teamColor = (player: number) => (teamOf(player) === 0 ? 'var(--x)' : 'var(--o)');

/**
 * True for `ms` after each trick (e.g. while the played cards are shown).
 * Known in the same render as the trick: a render without it would take the
 * cards off the table and fly them in again.
 */
export function useTrickHold(tricks: number, ms: number) {
  // The last trick already shown (a game opened mid-way doesn't hold).
  const [shown, setShown] = useState(tricks);
  useEffect(() => {
    if (tricks === shown) return;
    const timer = setTimeout(() => setShown(tricks), ms);
    return () => clearTimeout(timer);
  }, [tricks, shown, ms]);
  return tricks !== shown && tricks !== 0;
}

interface Props {
  view: BriscolaView;
  name: (id: PlayerId) => string;
  /** The "you" player, for second-person messages. */
  you?: PlayerId | null;
  /** Whoever sees this screen can play the current card. */
  canPlay: boolean;
  onPlay: (card: BriscolaCard) => void;
  /** Shown instead of the hand (e.g. "Passa il dispositivo"). */
  handCover?: ReactNode;
  /** Something covers the table (e.g. the end-of-hand summary): no turn reminder. */
  paused?: boolean;
}

/** The teams (or the two players) as sides of a "best of 3" match. */
export function briscolaSides(view: BriscolaView, name: (id: PlayerId) => string, you?: PlayerId | null): MatchSide[] {
  return [0, 1].map((team) => ({
    name: listNames(view.players.flatMap((id, i) => (teamOf(i) === team ? [id === you ? t`Tu` : name(id)] : []))),
    color: teamColor(team),
  }));
}

/** End of a hand of a "best of 3" match. */
export function BriscolaMatchDialog({
  view,
  name,
  you,
  onClose,
}: {
  view: BriscolaView;
  name: (id: PlayerId) => string;
  you?: PlayerId | null;
  onClose: () => void;
}) {
  return (
    <MatchDialog
      match={view.match!}
      sides={briscolaSides(view, name, you)}
      hint={t`Punti presi in ogni mano: vince la mano chi supera 60.`}
      onClose={onClose}
    />
  );
}

/** Table, trump card, deck and hand: shared by local and online games. */
export function BriscolaTable({ view, name, you, canPlay: canMove, onPlay, handCover, paused = false }: Props) {
  const held = useTrickHold(view.tricks, BRISCOLA.trickHoldMs);
  // No card can be played until the trick is collected and the drawn cards have landed.
  const drawing = useTrickHold(view.tricks, BRISCOLA.drawLandMs);
  // A short pause after each card, before the next player can play.
  const settling = useTurnGap(view.turn);
  const canPlay = canMove && !settling;
  const n = view.players.length;
  const base = view.me >= 0 ? view.me : 0;
  const rel = (i: number) => (i - base + n) % n;
  // Seats around the table: the viewer at the bottom, then counterclockwise.
  const seatOf = (i: number) => (n === 2 ? ['bottom', 'top'] : ['bottom', 'right', 'top', 'left'])[rel(i)];
  const current = view.over || held ? null : view.players[view.turn];
  const who = (i: number) => (view.players[i] === you ? t`Tu` : name(view.players[i]));

  // When the game ends, the last trick stays on the table.
  const showLast = (held || view.over) && view.lastTrick !== null;
  const plays = showLast ? view.lastTrick!.plays : view.table;
  const winner = showLast ? view.lastTrick!.winner : undefined;

  let status: ReactNode;
  if (view.over && view.points) {
    const [a, b] = view.points;
    const best = a > 60 ? 0 : b > 60 ? 1 : -1;
    const winners = view.players.flatMap((_, i) => (teamOf(i) === best ? [i] : []));
    const names = listNames(winners.map((i) => name(view.players[i])));
    const won = winners.some((i) => view.players[i] === you);
    // A "best of 3" match is won by whoever wins its last hand.
    status =
      best < 0 ? (
        t`Pareggio: 60 a 60!`
      ) : view.match ? (
        <>
          {won
            ? n === 4
              ? t`Avete vinto la partita al meglio di 3!`
              : t`Hai vinto la partita al meglio di 3!`
            : n === 4
              ? t`Vincono ${names} al meglio di 3!`
              : t`Vince ${ph({ name: names })} al meglio di 3!`}{' '}
          <PartyPopper size={20} />
        </>
      ) : won ? (
        <>
          {n === 4 ? t`Avete vinto!` : t`Hai vinto!`} <PartyPopper size={20} />
        </>
      ) : (
        <>
          {n === 4 ? t`Vincono ${names}!` : t`Vince ${ph({ name: names })}!`} <PartyPopper size={20} />
        </>
      );
  } else if (held && winner !== undefined) {
    status = view.players[winner] === you ? t`Prendi tu` : t`${ph({ name: name(view.players[winner]) })} prende`;
  } else {
    const p = view.players[view.turn];
    status =
      p === you
        ? t`Tocca a te`
        : canPlay
          ? t`${ph({ name: name(p) })}: gioca una carta`
          : t`Tocca a ${ph({ name: name(p) })}…`;
  }

  const teamName = (team: number) => {
    const ids = view.players.flatMap((_, i) => (teamOf(i) === team ? [i] : []));
    return listNames(ids.map(who));
  };

  // Whoever sees the table: the seats turn when it changes (same device).
  const seat = (i: number) => `seat-${i}`;
  const mySpot = view.me >= 0 ? seat(view.me) : undefined;

  return (
    <CardMotion
      trigger={`${view.tricks}-${view.table.length}`}
      reset={view.me}
      // Cards drawn after a trick leave the deck once the trick is collected.
      from={(key) =>
        key.startsWith('b') || view.hand?.some((c) => cardKey(c) === key)
          ? { spot: 'deck', delay: held ? BRISCOLA.drawDelayMs : 0 }
          : null
      }
    >
      <div className="bc-players">
        {view.players.map((id, i) => (
          <span
            key={id}
            className={i === view.turn && current ? 'active' : ''}
            style={{ ['--c' as string]: teamColor(i) }}
          >
            {who(i)}
            {id === you && name(id) !== t`Tu` && <small>{t`(tu)`}</small>}
            <small className="with-icon" title={t`Carte prese`}>
              <Layers size={13} /> {view.takenCounts[i]}
            </small>
          </span>
        ))}
      </div>
      {view.match && <MatchBar match={view.match} sides={briscolaSides(view, name, you)} />}
      <p className={`status with-icon ${view.over ? 'done' : ''}`}>{status}</p>
      {!view.over && view.points && (
        <div className="bc-live" aria-label={t`Punti presi`}>
          {view.points.map((pts, t) => (
            <span key={t} style={{ ['--c' as string]: teamColor(t) }}>
              {teamName(t)} <b>{pts}</b>
            </span>
          ))}
        </div>
      )}

      <div
        className={`bc-table turn-halo n${n}`}
        style={{ ['--turn-color' as string]: current ? teamColor(view.turn) : undefined }}
      >
        {view.players.map((id, i) =>
          rel(i) === 0 && view.me >= 0 ? null : (
            <div key={id} className={`bc-seat ${seatOf(i)}`} data-spot={seat(i)}>
              <span className="bc-seat-name" style={{ ['--c' as string]: teamColor(i) }}>
                {who(i)}
              </span>
              <div className="bc-backs" data-zone={`backs-${i}`}>
                {Array.from({ length: view.handCounts[i] }, (_, k) => (
                  <CardBack key={k} small card={`b${i}-${k}`} />
                ))}
              </div>
            </div>
          ),
        )}

        <div className="bc-stock" title={t`Briscola: ${ph({ suit: tr(SUIT_NAMES[view.briscola.suit]) })}`}>
          {view.deckCount > 0 ? (
            <>
              <PlayingCard card={view.briscola} small className="bc-trump" />
              {view.deckCount > 1 && <CardBack small className="bc-deck" spot="deck" />}
              <span className="bc-count">{view.deckCount}</span>
            </>
          ) : (
            <span className="bc-trump-suit">
              <SuitIcon suit={view.briscola.suit} size={30} />
            </span>
          )}
        </div>

        <div className="bc-trick" data-zone="trick">
          {plays.map((p) => (
            <div
              key={cardKey(p.card)}
              className={`bc-played ${seatOf(p.player)}`}
              data-card={cardKey(p.card)}
              data-from={seat(p.player)}
              // Once taken, the trick goes to whoever took it.
              data-to={winner !== undefined ? seat(winner) : undefined}
            >
              <PlayingCard card={p.card} highlight={p.player === winner} />
            </div>
          ))}
        </div>
      </div>

      <p className="hint with-icon">
        <Spade size={14} /> {t`Briscola:`} <b>{tr(SUIT_NAMES[view.briscola.suit])}</b>
        {' · '}
        {view.deckCount > 0 ? t`${ph({ n: view.deckCount })} nel mazzo` : t`mazzo finito`}
      </p>

      {view.over && view.points ? (
        <div className="bc-summary card">
          {view.points.map((pts, t) => (
            <div key={t} className={pts > 60 ? 'win' : ''} style={{ ['--c' as string]: teamColor(t) }}>
              <span>{teamName(t)}</span>
              <b>{pts}</b>
            </div>
          ))}
          <p className="hint">{t`Asso 11, Tre 10, Re 4, Cavallo 3, Fante 2. Vince chi supera 60.`}</p>
        </div>
      ) : handCover ? (
        <div className="bc-hand cover" data-spot={mySpot}>
          {handCover}
        </div>
      ) : view.hand ? (
        <div className="bc-hand" aria-label={t`La tua mano`} data-spot={mySpot} data-zone="hand">
          {view.hand.map((c) => (
            <PlayingCard
              key={cardKey(c)}
              data-card={cardKey(c)}
              card={c}
              disabled={!canPlay || drawing}
              className={canPlay && !drawing ? 'playable' : ''}
              onClick={() => onPlay(c)}
            />
          ))}
        </div>
      ) : null}

      <TurnBanner
        current={current}
        you={you}
        paused={held || paused}
        settling={settling}
        name={name}
        color={(id) => teamColor(view.players.indexOf(id))}
        icon={() => <Hand size={44} />}
      />
    </CardMotion>
  );
}
