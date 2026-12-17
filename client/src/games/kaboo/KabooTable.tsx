import type { MessageDescriptor } from '@lingui/core';
import { t, ph, msg, plural } from '@lingui/core/macro';
import {
  KABOO_PEEKS,
  kabooTarget,
  type KabooCard,
  type KabooMove,
  type KabooPower,
  type KabooSlotRef,
  type KabooView,
  type PlayerId,
} from '@veroplay/shared';
import { Eye, Megaphone, PartyPopper, Repeat2, Timer, Zap } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { TurnBanner } from '../../components/TurnBanner';
import { listNames, tr } from '../../i18n';
import { useCountdown } from '../../components/TimerChip';
import { CardBack, CardFace, cardName } from './KabooCard';
import { KABOO } from '../../components/cards/timing';
import { Flights, slotKey, useFlights } from './KabooFlights';

/** Color of each seat at the table. */
const SEAT_COLORS = ['var(--x)', 'var(--o)', 'var(--ok)', 'var(--gold)'];
export const seatColor = (i: number) => SEAT_COLORS[i % SEAT_COLORS.length];

const POWERS: Record<KabooPower, MessageDescriptor> = {
  own: msg`guarda una propria carta`,
  other: msg`guarda una carta di un avversario`,
  swap: msg`scambia due carte`,
  look: msg`guarda una carta e può scambiarne due`,
};

interface Props {
  view: KabooView;
  name: (id: PlayerId) => string;
  /** The viewer can make moves (false for spectators). */
  canAct: boolean;
  /** The "you" player, for second-person messages and the banner. */
  you?: PlayerId | null;
  onMove: (move: KabooMove) => void;
  /** Changes with every update, to restart the countdown. */
  tick: unknown;
}

interface Flash extends KabooSlotRef {
  card: KabooCard;
  seq: number;
}

/** Kaboo table: shared by online games and games against the computer. */
export function KabooTable({ view: v, name, canAct, you, onMove, tick }: Props) {
  const [flash, setFlash] = useState<Flash | null>(null);
  const [shout, setShout] = useState<number | null>(null);
  /** First card chosen for a J/Q swap. */
  const [sel, setSel] = useState<KabooSlotRef | null>(null);
  const counted = useCountdown(v.timeLeft, tick);
  // The time limit of a turn includes the pause before it: never show more than the limit.
  const left = counted !== null && v.phase === 'play' && v.rules.timer ? Math.min(counted, v.rules.timer) : counted;
  const root = useRef<HTMLDivElement>(null);
  const { flights, hidden, touched, landed } = useFlights(root, v);
  /** Classes of a place while a card flies to it, or after a move touched it. */
  const fx = (key: string) => `${hidden.has(key) ? 'kb-hidden' : ''} ${touched?.keys.includes(key) ? 'kb-touch' : ''}`;

  // A new turn starts only after a pause, to follow the last move.
  const [settling, setSettling] = useState(false);
  const turnRef = useRef({ turn: v.turn, hand: v.hand });
  // A layout effect: the table must not look playable for a frame when the turn changes.
  useLayoutEffect(() => {
    const was = turnRef.current;
    turnRef.current = { turn: v.turn, hand: v.hand };
    if (v.phase !== 'play' || (was.turn === v.turn && was.hand === v.hand)) return;
    setSettling(true);
    const timer = setTimeout(() => setSettling(false), KABOO.turnGapMs);
    return () => {
      clearTimeout(timer);
      setSettling(false);
    };
  }, [v.turn, v.hand]);

  const me = v.me;
  const mine = canAct && me >= 0;
  const myTurn = mine && v.phase === 'play' && v.turn === me && !settling;
  const idle = myTurn && !v.holding && !v.power;
  /** The card drawn from the deck can go straight to the discards. */
  const canDiscard = myTurn && v.holding && v.drawnFrom === 'deck';
  const current = v.phase === 'play' ? v.players[v.turn] : null;
  const isYou = (i: number) => you != null && v.players[i] === you;
  const who = (i: number) => (isYou(i) ? t`Tu` : name(v.players[i]));
  /** Second-person text for "you", third-person (with `{name}`) for the others. */
  const say = (
    i: number,
    yours: MessageDescriptor,
    theirs: MessageDescriptor,
    params: Record<string, string | number> = {},
  ) => (isYou(i) ? tr(yours, params) : tr(theirs, { name: name(v.players[i]), ...params }));

  // Cards seen for a moment, and the "Kaboo!" shout.
  const l = v.last;
  // A layout effect: the card looked at must not show face down for a frame first.
  useLayoutEffect(() => {
    if (l?.kind === 'peek' && l.card) setFlash({ owner: l.owner, slot: l.slot, card: l.card, seq: v.seq });
    else if (l?.kind === 'snap' && !l.ok) setFlash({ owner: l.player, slot: l.slot, card: l.card, seq: v.seq });
    // Any other move (e.g. the exchange after a black King) may move the card shown.
    else setFlash(null);
    if (l?.kind === 'kaboo') setShout(v.seq);
  }, [v.seq]);
  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(null), KABOO.peekFaceUpMs);
    return () => clearTimeout(timer);
  }, [flash]);
  useEffect(() => {
    if (shout === null) return;
    const timer = setTimeout(() => setShout(null), KABOO.shoutMs);
    return () => clearTimeout(timer);
  }, [shout]);
  useEffect(() => {
    if (v.power !== 'swap') setSel(null);
  }, [v.power, v.seq]);

  /** What touching a card does now, if anything. */
  function action(owner: number, slot: number): (() => void) | null {
    const sv = v.slots[owner][slot];
    if (!mine || sv === null) return null;
    if (v.phase === 'peek') {
      return owner === me && sv === 'back' && v.peeked.length < KABOO_PEEKS
        ? () => onMove({ type: 'look', slot })
        : null;
    }
    if (v.phase !== 'play') return null;
    if (myTurn && v.holding) return owner === me ? () => onMove({ type: 'swap', slot }) : null;
    if (myTurn && (v.power === 'own' || v.power === 'other' || v.power === 'look')) {
      const ok = v.power === 'look' || (v.power === 'own' ? owner === me : owner !== me);
      return ok ? () => onMove({ type: 'peek', owner, slot }) : null;
    }
    if (myTurn && v.power === 'swap') {
      if (owner === v.caller) return null;
      return () => {
        if (!sel) setSel({ owner, slot });
        else if (sel.owner === owner && sel.slot === slot) setSel(null);
        else {
          onMove({ type: 'exchange', a: sel, b: { owner, slot } });
          setSel(null);
        }
      };
    }
    if (v.snapOpen && owner === me && v.caller !== me) return () => onMove({ type: 'snap', slot });
    return null;
  }

  // Message about the last move.
  let note: ReactNode = '';
  if (l) {
    switch (l.kind) {
      case 'draw':
        note = say(l.player, msg`Tu peschi dal mazzo`, msg({ message: '{name} pesca dal mazzo' }));
        break;
      case 'take':
        note = say(
          l.player,
          msg({ message: 'Tu prendi {card} dagli scarti' }),
          msg({ message: '{name} prende {card} dagli scarti' }),
          { card: cardName(l.card) },
        );
        break;
      case 'swap':
        note = say(
          l.player,
          msg({ message: 'Tu tieni la carta e scarti {card}' }),
          msg({ message: '{name} tiene la carta e scarta {card}' }),
          { card: cardName(l.card) },
        );
        break;
      case 'discard': {
        const text = say(l.player, msg({ message: 'Tu scarti {card}' }), msg({ message: '{name} scarta {card}' }), {
          card: cardName(l.card),
        });
        note = l.power ? (
          <>
            {text} <Zap size={16} /> {tr(POWERS[l.power])}
          </>
        ) : (
          text
        );
        break;
      }
      case 'peek':
        note = (
          <>
            <Eye size={16} />{' '}
            {l.owner === l.player
              ? say(l.player, msg`Tu guardi una tua carta`, msg({ message: '{name} guarda una sua carta' }))
              : isYou(l.owner)
                ? t`${ph({ name: name(v.players[l.player]) })} guarda una tua carta`
                : say(
                    l.player,
                    msg({ message: 'Tu guardi una carta di {target}' }),
                    msg({ message: '{name} guarda una carta di {target}' }),
                    { target: name(v.players[l.owner]) },
                  )}
          </>
        );
        break;
      case 'exchange':
        note = (
          <>
            <Repeat2 size={16} />{' '}
            {say(l.player, msg`Tu scambi due carte`, msg({ message: '{name} scambia due carte' }))}
          </>
        );
        break;
      case 'skip':
        note = say(l.player, msg`Tu non usi il potere`, msg({ message: '{name} non usa il potere' }));
        break;
      case 'snap':
        note = l.ok ? (
          <>
            <Zap size={16} />{' '}
            {say(
              l.player,
              msg({ message: 'Scarto rapido! Tu scarti {card}' }),
              msg({ message: 'Scarto rapido! {name} scarta {card}' }),
              { card: cardName(l.card) },
            )}
          </>
        ) : (
          say(
            l.player,
            msg({ message: '{card} non è uguale: tu peschi una carta di penalità' }),
            msg({ message: '{card} non è uguale: {name} pesca una carta di penalità' }),
            { card: cardName(l.card) },
          )
        );
        break;
      case 'kaboo':
        note = (
          <>
            <Megaphone size={16} />{' '}
            {say(l.player, msg`Tu chiami «Change!»`, msg({ message: '{name} chiama «Change!»' }))}
          </>
        );
        break;
      case 'timeout':
        note = (
          <>
            <Timer size={16} />{' '}
            {say(
              l.player,
              msg`Tempo scaduto: tu passi il turno`,
              msg({ message: 'Tempo scaduto: {name} passa il turno' }),
            )}
          </>
        );
        break;
    }
  }

  const heldBy = !v.holding
    ? undefined
    : isYou(v.turn)
      ? t`In mano a te`
      : t`In mano a ${ph({ name: name(v.players[v.turn]) })}`;

  let status: ReactNode;
  if (v.phase === 'peek') {
    status = !mine
      ? t`Tutti guardano 2 carte…`
      : v.peeked.length < KABOO_PEEKS
        ? t`Tocca 2 tue carte per guardarle`
        : t`Ricorda le tue carte!`;
  } else if (v.phase === 'scored') {
    status = t`Mano finita: ecco i punti`;
  } else if (v.phase === 'over') {
    const w = v.winners ?? [];
    status =
      w.length === 0 ? (
        t`Parità!`
      ) : (
        <>
          {w.some(isYou) ? t`Hai vinto!` : t`Vince ${ph({ names: listNames(w.map((i) => name(v.players[i]))) })}!`}{' '}
          <PartyPopper size={20} />
        </>
      );
  } else if (myTurn) {
    if (v.holding)
      status =
        v.drawnFrom === 'deck' ? t`Scambiala con una tua carta o scartala` : t`Tocca una tua carta per sostituirla`;
    else if (v.power === 'own') status = t`Potere: guarda una delle tue carte`;
    else if (v.power === 'other') status = t`Potere: guarda una carta di un avversario`;
    else if (v.power === 'look') status = t`Potere del Re nero: guarda una carta qualsiasi`;
    else if (v.power === 'swap')
      status = sel ? t`Scegli la seconda carta da scambiare` : t`Potere: scegli due carte da scambiare`;
    else
      status =
        v.caller !== null
          ? t`Ultimo turno: pesca una carta`
          : t`Pesca dal mazzo, prendi dagli scarti o chiama «Change!»`;
  } else if (!(mine && v.turn === me)) {
    status = t`Tocca a ${ph({ name: who(v.turn) })}…`;
  } else {
    status = t`Tocca a te!`;
  }

  const target = kabooTarget(v.rules.length);
  const snapHint = mine && v.phase === 'play' && v.snapOpen && v.caller !== me && !(myTurn && (v.holding || v.power));
  const order = me >= 0 ? [...v.players.keys()].filter((i) => i !== me).concat(me) : [...v.players.keys()];
  const timerLabel =
    v.phase === 'peek' ? t`Tempo per guardare` : v.phase === 'scored' ? t`Prossima mano tra` : t`Tempo per la mossa`;

  function grid(owner: number) {
    const cards = v.slots[owner];
    const isMe = owner === me;
    return (
      <div
        key={owner}
        className={`kb-player ${isMe ? 'me' : ''} ${owner === v.turn && v.phase === 'play' ? 'active' : ''} ${owner === v.caller ? 'locked' : ''}`}
        style={{ ['--seat' as string]: seatColor(owner) }}
      >
        <div className="kb-grid" style={{ ['--cols' as string]: Math.max(2, Math.ceil(cards.length / 2)) }}>
          {cards.map((sv, slot) => {
            const shown =
              flash && flash.owner === owner && flash.slot === slot ? flash.card : sv !== 'back' ? sv : null;
            const act = action(owner, slot);
            const picked = sel?.owner === owner && sel.slot === slot;
            const key = slotKey(owner, slot);
            if (sv === null) return <span key={slot} data-kb={key} className="kb-card kb-empty" aria-hidden />;
            // biome-ignore-start lint/correctness/useJsxKeyInIterable: a single child of the keyed slot below, not a list item
            const face = shown ? (
              <CardFace card={shown} className={flash?.slot === slot && flash.owner === owner ? 'kb-flash' : ''} />
            ) : (
              <CardBack />
            );
            // biome-ignore-end lint/correctness/useJsxKeyInIterable: see above
            const label = shown
              ? cardName(shown)
              : t`Carta coperta ${ph({ n: slot + 1 })} di ${ph({ name: who(owner) })}`;
            const eye = touched?.peek && touched.keys.includes(key) && <Eye className="kb-eye" size={18} aria-hidden />;
            const style = touched?.keys.includes(key) ? { ['--touch' as string]: seatColor(touched.seat) } : undefined;
            return act ? (
              <button
                key={slot}
                type="button"
                data-kb={key}
                className={`kb-slot playable ${picked ? 'picked' : ''} ${fx(key)}`}
                style={style}
                onClick={act}
                aria-label={label}
              >
                {face}
                {eye}
              </button>
            ) : (
              <span key={slot} data-kb={key} className={`kb-slot ${fx(key)}`} style={style} aria-label={label}>
                {face}
                {eye}
              </span>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div ref={root} className="kb-root">
      <div className="kb-seats">
        {v.players.map((id, i) => (
          <span
            key={id}
            className={`kb-seat ${i === v.turn && v.phase === 'play' ? 'active' : ''} ${v.winners?.includes(i) ? 'won' : ''}`}
            style={{ ['--seat' as string]: seatColor(i) }}
          >
            {name(id)}
            {id === you && name(id) !== t`Tu` && <small>{t`(tu)`}</small>}
            {target !== null && (
              <b className="kb-total" title={t`Punti`}>
                {v.totals[i]}
              </b>
            )}
            {i === v.caller && <em className="kb-called">Change!</em>}
          </span>
        ))}
      </div>

      {(target !== null || v.rules.timer > 0) && (
        <p className="kb-rules">
          {[
            target !== null && t`A punti: ${ph({ target })} · mano ${ph({ n: v.hand + 1 })}`,
            v.rules.timer > 0 && t`${ph({ n: v.rules.timer })} secondi per mossa`,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      )}

      <p className={`status with-icon steady ${v.phase === 'over' ? 'done' : ''}`}>
        {status}
        {left !== null && v.phase !== 'over' && (
          <span
            className={`kb-timer ${left <= 3 ? 'urgent' : ''}`}
            title={timerLabel}
            aria-label={`${timerLabel}: ${left}s`}
          >
            <Timer size={15} /> {left}s
          </span>
        )}
      </p>

      <div
        className="kb-table turn-halo"
        style={{ ['--turn-color' as string]: current ? seatColor(v.turn) : undefined }}
      >
        <div className="kb-others">{order.filter((i) => i !== me).map(grid)}</div>

        <div className="kb-center">
          <button
            type="button"
            data-kb="deck"
            className="kb-pile"
            disabled={!idle}
            onClick={() => onMove({ type: 'draw' })}
            aria-label={plural(v.deckCount, { one: `Pesca dal mazzo (# carta)`, other: `Pesca dal mazzo (# carte)` })}
          >
            <CardBack />
            <span className="kb-label">
              {t`Mazzo`} · {v.deckCount}
            </span>
          </button>
          <button
            type="button"
            data-kb="discard"
            className={`kb-pile ${fx('discard')}`}
            disabled={!canDiscard && (!idle || !v.top || !v.slots[me]?.some(Boolean))}
            onClick={() => onMove(canDiscard ? { type: 'discard' } : { type: 'take' })}
            aria-label={
              canDiscard
                ? t`Scarta la carta pescata`
                : v.top
                  ? t`Prendi ${ph({ card: cardName(v.top) })} dagli scarti`
                  : t`Scarti`
            }
          >
            {v.top ? (
              <CardFace key={v.top.id} card={v.top} className={`kb-landed ${v.snapOpen ? 'snap' : ''}`} />
            ) : (
              <span className={`kb-card kb-empty ${canDiscard ? 'target' : ''}`} />
            )}
            <span className="kb-label">{t`Scarti`}</span>
          </button>
          {/* Always there (empty when nobody holds a card): cards fly to and from it. */}
          <div
            data-kb="held"
            className={`kb-held ${v.holding ? '' : 'empty'} ${fx('held')}`}
            style={{ ['--seat' as string]: seatColor(v.turn) }}
          >
            {v.drawn ? <CardFace card={v.drawn} /> : <CardBack />}
            {/* The column is narrow: a long name is cut, the full text is in the title. */}
            <span className="kb-label" title={heldBy}>
              {heldBy ?? ' '}
            </span>
          </div>
        </div>

        {me >= 0 && grid(me)}
      </div>

      <p className="kb-note with-icon">{note}</p>
      {/* Always there, so the page doesn't change height when it comes and goes. */}
      <p className={`hint kb-snap-hint ${snapHint ? '' : 'off'}`} aria-hidden={!snapHint}>
        <Zap size={15} />{' '}
        {t`Scarto rapido: tocca una tua carta uguale a quella in cima agli scarti (se sbagli, peschi una carta)`}
      </p>

      <div className="kb-actions">
        {idle && v.caller === null && (
          <button type="button" className="btn kb-kaboo" onClick={() => onMove({ type: 'kaboo' })}>
            <Megaphone size={22} /> Change!
          </button>
        )}
        {myTurn && v.power && (
          <button type="button" className="btn" onClick={() => onMove({ type: 'skip' })}>
            {t`Non usare il potere`}
          </button>
        )}
        {v.phase === 'scored' && mine && (
          <button type="button" className="btn primary" onClick={() => onMove({ type: 'next' })}>
            {t`Prossima mano`}
          </button>
        )}
      </div>

      {v.scores && (
        <table className="kb-scores">
          <thead>
            <tr>
              <th>{t`Giocatore`}</th>
              <th>{t`Mano`}</th>
              {target !== null && <th>{t`Totale`}</th>}
            </tr>
          </thead>
          <tbody>
            {v.players.map((id, i) => (
              <tr key={id} className={v.winners?.includes(i) ? 'won' : ''}>
                <td style={{ ['--seat' as string]: seatColor(i) }} className="kb-who">
                  {name(id)} {i === v.caller && <em className="kb-called">Change!</em>}
                </td>
                <td>{v.scores![i]}</td>
                {target !== null && (
                  <td>
                    <b>{v.totals[i]}</b>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {shout !== null && (
        <div className="kb-shout" key={shout} role="status" onClick={() => setShout(null)}>
          <span>Change!</span>
        </div>
      )}

      <TurnBanner
        current={current}
        you={you}
        name={(id) => name(id)}
        color={(id) => seatColor(v.players.indexOf(id))}
        icon={() => <Repeat2 size={44} />}
        paused={shout !== null}
        settling={settling}
      />
      <Flights flights={flights} onDone={landed} />
    </div>
  );
}
