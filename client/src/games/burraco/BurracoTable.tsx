import type { MessageDescriptor } from '@lingui/core';
import { t, ph, msg, plural } from '@lingui/core/macro';
import {
  burracoArrange,
  burracoIsBurraco,
  burracoIsClean,
  burracoTeamOf,
  burracoTeams,
  burracoValue,
  type BurracoCard,
  type BurracoMeld,
  type BurracoMove,
  type BurracoView,
  type PlayerId,
} from '@veroplay/shared';
import { ArrowDownUp, Bot, Layers, PackageOpen, Sparkles, Timer, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { playSound } from '../../audio';
import { useEndDetails } from '../../components/endDetails';
import { TurnBanner } from '../../components/TurnBanner';
import { useCountdown } from '../../components/TimerChip';
import { listNames, tr } from '../../i18n';
import { CardBack, CardFace, cardName } from './BurracoCard';
import './burraco.css';

/** Color of each team at the table. */
const TEAM_COLORS = ['var(--x)', 'var(--o)'];
const teamColor = (team: number) => TEAM_COLORS[team % TEAM_COLORS.length];

interface Props {
  view: BurracoView;
  name: (id: PlayerId) => string;
  /** The viewer can make moves (false for spectators). */
  canAct: boolean;
  /** The "you" player, for second-person messages and the banner. */
  you?: PlayerId | null;
  onMove: (move: BurracoMove) => void;
  /** Error of the last move, if the table shows it (local games). */
  error?: string | null;
  /** Changes with every update, to restart the countdowns. */
  tick: unknown;
}

/** Suit order for sorting: hearts, spades, diamonds, clubs (colors alternate). */
const SUIT_ORDER = [0, 2, 1, 3];
const bySuit = (a: BurracoCard, b: BurracoCard) =>
  (a.suit === null ? 9 : SUIT_ORDER[a.suit]) - (b.suit === null ? 9 : SUIT_ORDER[b.suit]) || a.rank - b.rank;
const byRank = (a: BurracoCard, b: BurracoCard) =>
  (a.rank === 0 ? 99 : a.rank) - (b.rank === 0 ? 99 : b.rank) || (a.suit ?? 9) - (b.suit ?? 9);

/** Burraco table: shared by online games and games against the computer. */
export function BurracoTable({ view: v, name, canAct, you, onMove, error, tick }: Props) {
  const [selected, setSelected] = useState<number[]>([]);
  const [sort, setSort] = useState<'suit' | 'rank'>('suit');
  const [details, setDetails] = useState(false);
  const left = useCountdown(v.timeLeft, tick);
  const nextIn = useCountdown(v.summaryLeft, tick);
  const teams = burracoTeams(v);
  const me = v.me;
  const myTeam = me >= 0 ? burracoTeamOf(v, me) : 0;
  const mine = canAct && me >= 0;
  const playing = v.phase === 'draw' || v.phase === 'play';
  const myTurn = mine && playing && v.turn === me;
  const current = playing ? v.seats[v.turn] : null;
  const over = v.phase === 'over';
  useEffect(() => {
    if (!over) setDetails(false);
  }, [over]);
  useEndDetails(over && v.lastHand ? () => setDetails(true) : null);

  // Cards no longer in hand can't stay selected.
  useEffect(() => {
    setSelected((sel) => sel.filter((id) => v.hand.some((c) => c.id === id)));
  }, [v.seq, v.round]);

  // The slide of a card at every move.
  const lastSeq = useRef(v.seq);
  useEffect(() => {
    if (v.seq === lastSeq.current) return;
    lastSeq.current = v.seq;
    playSound('card', 0, 0.8);
  }, [v.seq]);

  const hand = useMemo(() => [...v.hand].sort(sort === 'suit' ? bySuit : byRank), [v.hand, sort]);
  const chosen = hand.filter((c) => selected.includes(c.id));
  const canMeld = myTurn && v.phase === 'play' && chosen.length >= 3 && burracoArrange(chosen) !== null;
  const canDiscard = myTurn && v.phase === 'play' && chosen.length === 1;
  const attachable = (m: BurracoMeld) =>
    myTurn && v.phase === 'play' && chosen.length > 0 && m.team === myTeam && burracoArrange([...m.cards, ...chosen], m.kind) !== null;

  const isYou = (seat: number) => you != null && v.seats[seat] === you;
  const who = (seat: number) => (isYou(seat) ? t`Tu` : name(v.seats[seat]));
  const say = (seat: number, yours: MessageDescriptor, theirs: MessageDescriptor, params: Record<string, string | number> = {}) =>
    isYou(seat) ? tr(yours, params) : tr(theirs, { name: name(v.seats[seat]), ...params });
  const teamSeats = (team: number) => v.seats.flatMap((_, i) => (burracoTeamOf(v, i) === team ? [i] : []));
  const teamName = (team: number) => {
    if (teams === 2 && v.seats.length === 4 && me >= 0) return team === myTeam ? t`Noi` : t`Loro`;
    return listNames(teamSeats(team).map(who));
  };

  function toggle(id: number) {
    setSelected((sel) => (sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]));
  }

  function send(move: BurracoMove) {
    onMove(move);
    setSelected([]);
  }

  // Message about the last move.
  const l = v.last;
  let note: ReactNode = '';
  if (l) {
    switch (l.kind) {
      case 'deal':
        note = t`Smazzata ${ph({ n: v.round })}: carte distribuite`;
        break;
      case 'draw':
        note = say(l.seat, msg`Tu peschi dal mazzo`, msg({ message: '{name} pesca dal mazzo' }));
        break;
      case 'pickup':
        note = say(l.seat, msg({ message: 'Tu prendi gli scarti ({count})' }), msg({ message: '{name} prende gli scarti ({count})' }), { count: l.count });
        break;
      case 'meld':
        note = say(l.seat, msg`Tu cali una combinazione`, msg({ message: '{name} cala una combinazione' }));
        break;
      case 'attach':
        note = say(l.seat, msg`Tu attacchi a una combinazione`, msg({ message: '{name} attacca a una combinazione' }));
        break;
      case 'discard':
        note = l.pozzetto
          ? <><PackageOpen size={16} /> {say(l.seat, msg({ message: 'Tu scarti {card} e prendi il pozzetto' }), msg({ message: '{name} scarta {card} e prende il pozzetto' }), { card: cardName(l.card) })}</>
          : say(l.seat, msg({ message: 'Tu scarti {card}' }), msg({ message: '{name} scarta {card}' }), { card: cardName(l.card) });
        break;
      case 'pozzetto':
        note = <><PackageOpen size={16} /> {say(l.seat, msg`Tu prendi il pozzetto al volo!`, msg({ message: '{name} prende il pozzetto al volo!' }))}</>;
        break;
      case 'close':
        note = <><Sparkles size={16} /> {say(l.seat, msg`Tu chiudi la smazzata!`, msg({ message: '{name} chiude la smazzata!' }))}</>;
        break;
      case 'deckEnd':
        note = t`Il mazzo è finito: smazzata chiusa senza bonus`;
        break;
    }
  }

  let status: ReactNode;
  if (v.phase === 'over') status = t`Partita finita`;
  else if (v.phase === 'summary') status = t`Smazzata finita: ecco i punti`;
  else if (myTurn && v.phase === 'draw') status = t`Pesca dal mazzo o prendi tutti gli scarti`;
  else if (myTurn) status = t`Cala, attacca o scarta una carta per finire il turno`;
  else status = t`Tocca a ${ph({ name: who(v.turn) })}…`;

  function meldView(m: BurracoMeld) {
    const can = attachable(m);
    const badge = burracoIsBurraco(m) ? (burracoIsClean(m) ? t`Burraco pulito` : t`Burraco sporco`) : null;
    const touched = l && (l.kind === 'meld' || l.kind === 'attach') && l.meld === m.id;
    const label = `${m.cards.map(cardName).join(', ')}${badge ? ` · ${badge}` : ''}`;
    const body = (
      <>
        <span className="bu-fan">
          {m.cards.map((c) => (
            <CardFace key={c.id} card={c} className={c.id === m.wild ? 'bu-wild' : ''} />
          ))}
        </span>
        {badge && <em className={`bu-badge ${burracoIsClean(m) ? 'clean' : 'dirty'}`}>{badge}</em>}
      </>
    );
    return can ? (
      <button key={m.id} type="button" className={`bu-meld can ${touched ? 'touched' : ''}`} onClick={() => send({ type: 'attach', meld: m.id, cards: selected })} aria-label={t`Attacca a: ${ph({ label })}`}>
        {body}
      </button>
    ) : (
      <span key={m.id} className={`bu-meld ${touched ? 'touched' : ''}`} aria-label={label} role="img">
        {body}
      </span>
    );
  }

  function teamArea(team: number) {
    const melds = v.melds.filter((m) => m.team === team);
    return (
      <section key={team} className={`bu-team ${team === myTeam && me >= 0 ? 'mine' : ''}`} style={{ ['--team' as string]: teamColor(team) }}>
        <header className="bu-team-head">
          <b>{teamName(team)}</b>
          <span>{plural(v.scores[team], { one: '# punto', other: '# punti' })}</span>
          {v.took[team] && (
            <span className="bu-took" title={t`Ha preso il pozzetto`}>
              <PackageOpen size={14} /> {t`Pozzetto`}
            </span>
          )}
        </header>
        <div className="bu-melds">{melds.length ? melds.map(meldView) : <span className="hint">{t`Nessuna combinazione`}</span>}</div>
      </section>
    );
  }


  // Points of the last hand: between hands on the table, at the end behind the result's "Dettagli".
  const summary = v.lastHand && (
    <>
      <table className="kb-scores">
        <thead>
          <tr>
            <th />
            {[...Array(teams).keys()].map((team) => (
              <th key={team} style={{ color: teamColor(team) }}>{teamName(team)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          <Row label={t`Carte calate`} values={v.lastHand.map((h) => h.table)} />
          <Row label={t`Burraco`} values={v.lastHand.map((h) => h.burracos)} hint={v.lastHand.map((h) => t`${ph({ clean: h.clean })} puliti, ${ph({ dirty: h.dirty })} sporchi`)} />
          <Row label={t`Chiusura`} values={v.lastHand.map((h) => h.close)} />
          <Row label={t`Carte in mano`} values={v.lastHand.map((h) => h.hand)} />
          <Row label={t`Pozzetto non preso`} values={v.lastHand.map((h) => h.pozzetto)} />
          <Row label={t`Smazzata`} values={v.lastHand.map((h) => h.total)} strong />
          <Row label={t`Totale`} values={v.scores} strong />
        </tbody>
      </table>
      {v.phase === 'summary' && (
        <div className="kb-actions">
          {mine && (
            <button type="button" className="btn primary" onClick={() => send({ type: 'next' })}>
              {t`Prossima smazzata`}
            </button>
          )}
          {nextIn !== null && <span className="hint">{t`Si riparte da sola tra ${ph({ n: nextIn })}s`}</span>}
        </div>
      )}
    </>
  );

  const others = [...Array(teams).keys()].filter((team) => me < 0 || team !== myTeam);
  const timerLabel = t`Tempo per il turno`;

  return (
    <div className="bu-root">
      <div className="kb-seats">
        {v.seats.map((id, i) => (
          <span key={id} className={`kb-seat ${i === v.turn && playing ? 'active' : ''} ${v.winners?.includes(id) ? 'won' : ''}`} style={{ ['--seat' as string]: teamColor(burracoTeamOf(v, i)) }}>
            {v.cpu[i] && <Bot size={14} aria-label={t`Computer`} />}
            {who(i)}
            <small>{plural(v.handCounts[i], { one: '# carta', other: '# carte' })}</small>
          </span>
        ))}
      </div>
      <p className="kb-rules">
        {t`Traguardo ${ph({ target: v.target })} punti · smazzata ${ph({ n: v.round })}`}
        {v.cpu.some(Boolean) && <> · {t`con il computer: nessun punto in classifica`}</>}
      </p>

      <p className={`status with-icon ${v.phase === 'over' ? 'done' : ''}`}>
        {status}
        {left !== null && playing && (
          <span className={`kb-timer ${left <= 5 ? 'urgent' : ''}`} title={timerLabel} aria-label={`${timerLabel}: ${left}s`}>
            <Timer size={15} /> {left}s
          </span>
        )}
      </p>

      {v.lastHand && v.phase === 'summary' && <div className="bu-summary card">{summary}</div>}
      {v.lastHand && v.phase === 'over' && details && (
        <div className="bu-overlay" role="dialog" aria-modal aria-label={t`Fine partita`}>
          <div className="bu-summary card">
            <h2>{t`Fine partita`}</h2>
            {summary}
            <button type="button" className="btn primary" onClick={() => setDetails(false)} autoFocus>
              {t`Chiudi`}
            </button>
          </div>
        </div>
      )}

      <div className="bu-table turn-halo" style={{ ['--turn-color' as string]: current ? teamColor(burracoTeamOf(v, v.turn)) : undefined }}>
        {others.map(teamArea)}

        <div className="bu-center">
          <button type="button" className="kb-pile" disabled={!(myTurn && v.phase === 'draw')} onClick={() => send({ type: 'draw' })} aria-label={t`Pesca dal mazzo`}>
            <CardBack />
            <span className="kb-label">{t`Mazzo`} · {v.deckCount}</span>
          </button>
          <button
            type="button"
            className="bu-discards"
            disabled={!(myTurn && v.phase === 'draw' && v.discard.length > 0)}
            onClick={() => send({ type: 'pickup' })}
            aria-label={plural(v.discard.length, { one: 'Prendi gli scarti (# carta)', other: 'Prendi gli scarti (# carte)' })}
          >
            <span className="bu-fan">
              {v.discard.length ? v.discard.map((c, i) => <CardFace key={c.id} card={c} className={i === v.discard.length - 1 ? 'kb-landed' : ''} />) : <span className="kb-card kb-empty" />}
            </span>
            <span className="kb-label">{t`Scarti`} · {v.discard.length}</span>
          </button>
          <span className="bu-pozzetti" title={t`Pozzetti ancora da prendere`}>
            <span className="bu-stack">
              {Array.from({ length: Math.max(v.pozzetti, 1) }, (_, i) => (v.pozzetti ? <CardBack key={i} /> : <span key={i} className="kb-card kb-empty" />))}
            </span>
            <span className="kb-label">{t`Pozzetti`} · {v.pozzetti}</span>
          </span>
        </div>

        {me >= 0 ? teamArea(myTeam) : null}
      </div>

      <p className="kb-note with-icon">{note}</p>

      {me >= 0 && (
        <div className="bu-hand-area">
          <div className="bu-hand" role="group" aria-label={t`Le tue carte`}>
            {hand.map((c) => {
              const on = selected.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  className={`bu-card ${on ? 'on' : ''} ${c.id === v.pickedSingle ? 'picked' : ''}`}
                  disabled={!myTurn || v.phase !== 'play'}
                  onClick={() => toggle(c.id)}
                  aria-pressed={on}
                  aria-label={cardName(c)}
                >
                  <CardFace card={c} />
                </button>
              );
            })}
          </div>
          <div className="kb-actions">
            <button type="button" className="btn primary" disabled={!canMeld} onClick={() => send({ type: 'meld', cards: selected })}>
              <Layers size={18} /> {t`Cala`}
            </button>
            <button type="button" className="btn" disabled={!canDiscard} onClick={() => send({ type: 'discard', card: selected[0] })}>
              <Trash2 size={18} /> {t`Scarta`}
            </button>
            <button type="button" className="btn" onClick={() => setSort(sort === 'suit' ? 'rank' : 'suit')} title={t`Ordina le carte`}>
              <ArrowDownUp size={18} /> {sort === 'suit' ? t`Per valore` : t`Per seme`}
            </button>
          </div>
          {myTurn && v.phase === 'play' && (
            <p className="hint">
              {chosen.length === 0
                ? t`Tocca le carte per sceglierle: 3 o più per calare, una per scartare, o tocca una tua combinazione per attaccarle.`
                : plural(chosen.length, { one: '# carta scelta', other: '# carte scelte' })}
              {chosen.length > 0 && ` · ${chosen.reduce((a, c) => a + burracoValue(c), 0)} ${t`punti`}`}
            </p>
          )}
          {error && <p className="error">{error}</p>}
        </div>
      )}

      <TurnBanner current={current} you={you} name={(id) => name(id)} color={(id) => teamColor(burracoTeamOf(v, v.seats.indexOf(id)))} icon={() => <Layers size={44} />} />
    </div>
  );
}

function Row({ label, values, hint, strong }: { label: string; values: number[]; hint?: string[]; strong?: boolean }) {
  return (
    <tr className={strong ? 'bu-strong' : ''}>
      <th scope="row">{label}</th>
      {values.map((value, i) => (
        <td key={i} title={hint?.[i]}>
          {value > 0 && !strong ? `+${value}` : value}
        </td>
      ))}
    </tr>
  );
}
