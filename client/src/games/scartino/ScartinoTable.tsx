import {
  scartinoCanDraw,
  scartinoPlayable,
  scartinoTwins,
  type PlayerId, type ScartinoCard, type ScartinoMove, type ScartinoView } from '@veroplay/shared';
import { ChevronLeft, ChevronRight, Copy, Hand, Layers, Megaphone, PartyPopper, RotateCcw, RotateCw } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { TurnBanner } from '../../components/TurnBanner';
import { CardBack, CardFace, cardName, COLOR_NAMES, ColorShape } from './ScartinoCard';

/** Colore di ogni posto al tavolo (per turno, alone e messaggi). */
const SEAT_COLORS = ['var(--x)', 'var(--o)', 'var(--ok)', 'var(--gold)', 'var(--accent-2)', 'var(--accent)'];
export const seatColor = (i: number) => SEAT_COLORS[i % SEAT_COLORS.length];

const ORDER: Record<string, number> = { salta: 10, inverti: 11, pesca2: 12, cambia: 13, cambia4: 14 };
const sortKey = (c: ScartinoCard) => (c.color ?? 4) * 100 + (typeof c.face === 'number' ? c.face : ORDER[c.face]);

interface Props {
  view: ScartinoView;
  name: (id: PlayerId) => string;
  /** Chi guarda può fare mosse (falso per spettatori e CPU). */
  canAct: boolean;
  /** Il giocatore "tu", per i messaggi in seconda persona e il banner. */
  you?: PlayerId | null;
  onMove: (move: ScartinoMove) => void;
}

/** Tavolo di Scartino: comune a partite locali e online. */
export function ScartinoTable({ view: v, name, canAct, you, onMove }: Props) {
  // Carta Cambia colore in attesa del colore (giocata normale o gemella).
  const [picking, setPicking] = useState<{ id: number; twin: boolean } | null>(null);
  const me = v.me;
  const mine = canAct && me >= 0;
  const myTurn = mine && v.turn === me && v.winner === null;
  const playable = mine ? scartinoPlayable(v) : [];
  const twins = mine ? scartinoTwins(v) : [];
  const canDraw = mine && scartinoCanDraw(v);
  const current = v.winner === null ? v.players[v.turn] : null;
  const isYou = (i: number) => you != null && v.players[i] === you;
  const who = (i: number) => (isYou(i) ? 'Tu' : name(v.players[i]));
  const verb = (i: number, tu: string, lui: string) => `${who(i)} ${isYou(i) ? tu : lui}`;

  function play(card: ScartinoCard) {
    // Fuori turno (o se non si può scartare normalmente) vale come gemella.
    const twin = !playable.includes(card.id);
    if (twin && !twins.includes(card.id)) return;
    if (card.color === null) setPicking({ id: card.id, twin });
    else onMove({ type: twin ? 'twin' : 'play', card: card.id });
  }

  // Messaggio sull'ultima mossa.
  let note: ReactNode = '';
  const l = v.last;
  if (l) {
    switch (l.kind) {
      case 'play': {
        let text = `${l.twin ? 'Gemella! ' : ''}${verb(l.player, 'scarti', 'scarta')} ${cardName(l.card)}`;
        if (l.card.color === null) text += `: si gioca ${COLOR_NAMES[v.color]}`;
        if (l.victim !== undefined) {
          text += l.drew !== undefined
            ? `. ${verb(l.victim, `peschi ${l.drew} e salti`, `pesca ${l.drew} e salta`)} il turno`
            : `. ${verb(l.victim, 'salti', 'salta')} il turno`;
        }
        if (v.pending > 0 && (l.card.face === 'pesca2' || l.card.face === 'cambia4')) text += `. Accumulo: +${v.pending}`;
        note = text;
        break;
      }
      case 'draw':
        note = l.penalty
          ? `${verb(l.player, `peschi ${l.count} carte e salti`, `pesca ${l.count} carte e salta`)} il turno`
          : l.count ? `${verb(l.player, 'peschi', 'pesca')} una carta${l.reshuffled ? ' (scarti rimescolati)' : ''}` : 'Non ci sono più carte da pescare';
        break;
      case 'pass':
        note = verb(l.player, 'passi', 'passa');
        break;
      case 'call':
        note = <>{verb(l.player, 'dici', 'dice')} Scartino! <Megaphone size={16} /></>;
        break;
      case 'catch':
        note = <>{verb(l.player, 'cogli', 'coglie')} {isYou(l.target) ? 'te' : name(v.players[l.target])}: +{l.count} carte! <Hand size={16} /></>;
        break;
    }
  }

  let status: ReactNode;
  if (v.winner !== null) {
    status = <>{isYou(v.winner) ? 'Hai vinto!' : `Vince ${name(v.players[v.winner])}!`} <PartyPopper size={20} /></>;
  } else if (myTurn) {
    const lead = isYou(me) ? 'Tocca a te' : name(v.players[me]);
    const answer = v.top.face === 'pesca2' ? 'un Pesca 2' : 'un +4';
    status = v.pending > 0
      ? `${lead}: rispondi con ${answer} o pesca ${v.pending}`
      : v.drawn !== null
        ? `${lead}: gioca la carta pescata o passa`
        : playable.length ? `${lead}: scarta una carta` : `${lead}: pesca una carta`;
  } else {
    status = `Tocca a ${who(v.turn)}…`;
  }

  const hand = [...v.hand].sort((a, b) => sortKey(a) - sortKey(b));
  const canCall = mine && v.winner === null && !v.called[me] &&
    (v.hand.length === 1 || (v.hand.length === 2 && myTurn && playable.length > 0));
  const rules = [
    v.rules.freeDraw && 'Pesca libera',
    v.rules.stacking && 'Accumulo',
    v.rules.twinCard && 'Carta gemella',
  ].filter(Boolean);
  const catchable = mine && v.winner === null ? v.exposed.flatMap((e, i) => (e && i !== me ? [i] : [])) : [];
  const Arrow = v.direction === 1 ? ChevronRight : ChevronLeft;
  const Spin = v.direction === 1 ? RotateCw : RotateCcw;
  const mid = (hand.length - 1) / 2;
  const tilt = Math.min(4, 40 / Math.max(hand.length, 1));

  return (
    <>
      <div className="sc-seats">
        {v.players.map((id, i) => (
          <span key={id} className="sc-seat-wrap">
            {i > 0 && <Arrow size={14} className="sc-flow" aria-hidden />}
            <span
              className={`sc-seat ${i === v.turn && v.winner === null ? 'active' : ''} ${i === v.winner ? 'won' : ''}`}
              style={{ ['--seat' as string]: seatColor(i) }}
            >
              {name(id)}
              {id === you && name(id) !== 'Tu' && <small>(tu)</small>}
              <b className="sc-count"><Layers size={13} /> {v.counts[i]}</b>
              {v.called[i] && v.counts[i] === 1 && <em className="sc-called">Scartino!</em>}
            </span>
          </span>
        ))}
      </div>

      {rules.length > 0 && <p className="sc-rules">Regole: {rules.join(' · ')}</p>}

      <p className={`status with-icon ${v.winner !== null ? 'done' : ''}`}>{status}</p>

      <div className="sc-table turn-halo" style={{ ['--turn-color' as string]: current ? seatColor(v.turn) : undefined }}>
        <button
          type="button"
          className="sc-deck"
          disabled={!canDraw}
          onClick={() => onMove({ type: 'draw' })}
          aria-label={`Pesca (${v.deckCount} carte nel mazzo)`}
        >
          <CardBack />
          <span className="sc-pile-label">{v.pending > 0 ? `Pesca ${v.pending}` : 'Pesca'} · {v.deckCount}</span>
        </button>
        <div className="sc-discard">
          <CardFace key={v.top.id} card={v.top} chosen={v.color} className="sc-landed" />
          {v.pending > 0 && <span className="sc-pending" aria-label={`Accumulo: ${v.pending} carte`}>+{v.pending}</span>}
          <span className={`sc-pile-label sc-active k${v.color}`}>
            <ColorShape color={v.color} /> {COLOR_NAMES[v.color]}
          </span>
        </div>
        <div className={`sc-direction ${v.direction === 1 ? 'cw' : 'ccw'}`} title="Verso di gioco">
          <Spin size={22} />
          <span>{v.direction === 1 ? 'orario' : 'antiorario'}</span>
        </div>
      </div>

      <p className="sc-note with-icon">{note}</p>

      <div className="sc-actions">
        {canCall && (
          <button type="button" className="btn sc-call" onClick={() => onMove({ type: 'call' })}>
            <Megaphone size={22} /> Scartino!
          </button>
        )}
        {twins.length > 0 && (
          <button
            type="button"
            className="btn sc-twin"
            onClick={() => play(v.hand.find((c) => c.id === twins[0])!)}
          >
            <Copy size={18} /> Gemella!
          </button>
        )}
        {catchable.map((i) => (
          <button key={i} type="button" className="btn sc-catch" onClick={() => onMove({ type: 'catch', target: i })}>
            <Hand size={18} /> Cogli {name(v.players[i])}!
          </button>
        ))}
        {myTurn && v.drawn !== null && (
          <button type="button" className="btn" onClick={() => onMove({ type: 'pass' })}>
            Tieni la carta e passa
          </button>
        )}
      </div>

      {me >= 0 && (
        <div className="sc-hand" aria-label="La tua mano">
          <div className="sc-fan">
            {hand.map((c, i) => {
              const ok = playable.includes(c.id);
              const twin = twins.includes(c.id);
              return (
                <CardFace
                  key={c.id}
                  card={c}
                  playable={ok || twin}
                  dim={myTurn && !ok && !twin}
                  onClick={mine ? () => play(c) : undefined}
                  className={`${c.id === v.drawn ? 'drawn' : ''} ${twin ? 'twin' : ''}`}
                  style={{
                    ['--r' as string]: `${(i - mid) * tilt}deg`,
                    ['--y' as string]: `${Math.abs(i - mid) * tilt * 1.2}px`,
                  }}
                />
              );
            })}
          </div>
        </div>
      )}

      {picking !== null && (
        <div className="sc-picker-bg" onClick={() => setPicking(null)}>
          <div className="card stack center sc-picker" onClick={(e) => e.stopPropagation()}>
            <h2>Scegli il colore</h2>
            <div className="sc-picker-grid">
              {COLOR_NAMES.map((n, color) => (
                <button
                  key={n}
                  type="button"
                  className={`sc-color k${color}`}
                  onClick={() => {
                    const { id, twin } = picking;
                    setPicking(null);
                    onMove({ type: twin ? 'twin' : 'play', card: id, color });
                  }}
                >
                  <ColorShape color={color} size={20} /> {n}
                </button>
              ))}
            </div>
            <button type="button" className="btn" onClick={() => setPicking(null)}>Annulla</button>
          </div>
        </div>
      )}

      <TurnBanner
        current={current}
        you={you}
        name={(id) => name(id)}
        color={(id) => seatColor(v.players.indexOf(id))}
        icon={() => <Spin size={44} />}
      />
    </>
  );
}
