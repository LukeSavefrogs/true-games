import { ph, t } from '@lingui/core/macro';
import {
  BOARD_RENT_CARDS,
  BOARD_RENT_JAIL_FEE,
  BOARD_RENT_JAIL_TRIES,
  BOARD_RENT_MAX_COUNTERS,
  BOARD_RENT_MIN_RAISE,
  boardRentActor,
  boardRentNextBid,
  boardRentProperty,
  boardRentTimes,
  boardRentWorth,
  type BoardRentEvent,
  type BoardRentMove,
  type BoardRentTrade,
  type BoardRentView,
  type PlayerId,
} from '@veroplay/shared';
import {
  ArrowLeftRight,
  Building2,
  CircleQuestionMark,
  Dices,
  Gavel,
  Gift,
  Hammer,
  HandCoins,
  KeyRound,
  PartyPopper,
  ShoppingCart,
  TrendingUp,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { playSound, type SoundName } from '../../audio';
import { DieFace, useTumble } from '../../components/dice';
import { GameClock } from '../../components/GameClock';
import { TimerChip, useCountdown } from '../../components/TimerChip';
import { SLOW_IDLE, TurnBanner } from '../../components/TurnBanner';
import { tr } from '../../i18n';
import { BoardRentBoard, Buildings, money, Pawn, squareName } from './BoardRentBoard';
import {
  BuildDialog,
  DealtDialog,
  DeedDialog,
  EstateDialog,
  Goods,
  RaiseDialog,
  TradeDialog,
} from './BoardRentDialogs';
import { BoardRentNotice } from './BoardRentNotice';
import { deckName, eventText, levelText, rentsText, timesText } from './log';
import { BOARD_RENT_BUILT_MS, BOARD_RENT_PAID_MS, BOARD_RENT_RENTS_MS } from './timing';
import { useMoveAnimation } from './useMoveAnimation';
import './boardrent.css';

interface Props {
  view: BoardRentView;
  name: (id: PlayerId) => string;
  /** The player on this device, null for spectators. */
  you: PlayerId | null;
  onMove: (move: BoardRentMove) => void;
  /** Changes at every update, to start the countdown again. */
  tick: unknown;
  /** Called with true while a roll is being shown. */
  onBusy?: (busy: boolean) => void;
  /** The game is over for who is looking, even if others are still in it. */
  ended?: boolean;
}

type Open =
  | { kind: 'deed'; at: number }
  | { kind: 'estate'; player: number }
  | { kind: 'build' }
  | { kind: 'dealt' }
  | { kind: 'raise' }
  | { kind: 'trade'; counter?: BoardRentTrade };

/** Sounds of what happens on the table, besides dice and steps. */
const EVENT_SOUNDS: Partial<Record<BoardRentEvent['kind'], SoundName>> = {
  buy: 'right',
  won: 'right',
  salary: 'coin',
  rent: 'coin',
  tax: 'coin',
  jailed: 'capture',
  build: 'hammer',
  sell: 'hammer',
  raise: 'coin',
  trade: 'match',
  bankrupt: 'wrong',
};

/** Cards and the way out of prison sound only when money changes hands. */
function eventSound(event: BoardRentEvent): SoundName | undefined {
  if (event.kind === 'card') return event.gains.some((gain) => gain !== 0) ? 'coin' : undefined;
  if (event.kind === 'freed') return event.how === 'fee' ? 'coin' : undefined;
  return EVENT_SOUNDS[event.kind];
}

/** Plays the sound of the last new event. */
function useEventSounds({ log, seq }: BoardRentView) {
  const heard = useRef(seq);
  useEffect(() => {
    const fresh = log.filter((l) => l.id > heard.current);
    heard.current = seq;
    const sound = fresh.map((l) => eventSound(l.event)).findLast((s) => s !== undefined);
    if (sound) playSound(sound);
  }, [log, seq]);
}

/** What another player has just built, in a row: shown for a while, without stopping the game. */
function useBuilt({ log, seq, me }: BoardRentView) {
  const [seen, setSeen] = useState(seq);
  const last = log.at(-1);
  const isNew = last?.event.kind === 'build' && last.event.player !== me && last.id > seen;
  const [shown, setShown] = useState<{ id: number; player: number; levels: Map<number, number> } | null>(null);
  if (isNew) {
    const { player } = last.event as { player: number };
    const levels = new Map<number, number>();
    for (const { event } of log.slice(
      log.findLastIndex((l) => l.event.kind !== 'build' || l.event.player !== player) + 1,
    ))
      if (event.kind === 'build') levels.set(event.at, event.level);
    setSeen(last.id);
    setShown({ id: last.id, player, levels });
  } else if (seq < seen) {
    // A new game.
    setSeen(seq);
    setShown(null);
  }
  useEffect(() => {
    if (!shown) return;
    const id = setTimeout(() => setShown(null), BOARD_RENT_BUILT_MS);
    return () => clearTimeout(id);
  }, [shown]);
  return shown;
}

/** The rents have just grown: shown for a while, without stopping the game. */
function useRentsUp({ log, seq }: BoardRentView) {
  const [seen, setSeen] = useState(seq);
  const [shown, setShown] = useState<{ laps: number; times: number } | null>(null);
  const fresh = log.findLast((l) => l.id > seen && l.event.kind === 'rents');
  if (seq !== seen) {
    setSeen(seq);
    if (fresh) setShown(fresh.event as { laps: number; times: number });
    else if (seq < seen) setShown(null);
  }
  useEffect(() => {
    if (!shown) return;
    const id = setTimeout(() => setShown(null), BOARD_RENT_RENTS_MS);
    return () => clearTimeout(id);
  }, [shown]);
  return shown;
}

type RentEvent = Extract<BoardRentEvent, { kind: 'rent' }>;

/** The last rent you have paid or collected: shown for a while, without stopping the game. */
function usePaid({ log, seq, me }: BoardRentView) {
  const [seen, setSeen] = useState(seq);
  const [shown, setShown] = useState<{ id: number; event: RentEvent } | null>(null);
  if (seq !== seen) {
    const fresh = log.findLast(
      (l) => l.id > seen && l.event.kind === 'rent' && (l.event.player === me || l.event.to === me),
    );
    setSeen(seq);
    if (fresh) setShown({ id: fresh.id, event: fresh.event as RentEvent });
    else if (seq < seen) setShown(null);
  }
  useEffect(() => {
    if (!shown) return;
    const id = setTimeout(() => setShown(null), BOARD_RENT_PAID_MS);
    return () => clearTimeout(id);
  }, [shown]);
  return shown?.event ?? null;
}

/** The card drawn with the last roll, if any. */
function drawnCard(view: BoardRentView) {
  for (const { event } of view.log.toReversed()) {
    if (event.kind === 'roll' || event.kind === 'stuck') return null;
    if (event.kind === 'card') return event;
  }
  return null;
}

/** Board, players, actions and log: shared by games online and against the CPU. */
export function BoardRentTable({ view, name, you, onMove, tick, onBusy, ended = view.phase === 'over' }: Props) {
  const { rolling, busy, settled, pos, notice, dismiss } = useMoveAnimation(view);
  useEffect(() => onBusy?.(busy), [busy, onBusy]);
  useEventSounds(settled);
  const built = useBuilt(settled);
  const rentsUp = useRentsUp(settled);
  const paid = usePaid(settled);
  const tumble = useTumble(rolling, 2);
  const seconds = useCountdown(view.timeLeft, tick);
  // Who got which properties is shown once, as the game starts (a rematch too).
  const dealt = (v: BoardRentView): Open | null =>
    v.rolls === 0 && v.log.some((l) => l.event.kind === 'dealt') ? { kind: 'dealt' } : null;
  const [open, setOpen] = useState<Open | null>(() => dealt(view));
  const [lastSeq, setLastSeq] = useState(view.seq);
  if (view.seq !== lastSeq) {
    setLastSeq(view.seq);
    if (view.seq < lastSeq) setOpen(dealt(view));
  }

  const nameOf = (i: number) => name(view.players[i]);
  const { me } = settled;
  const playing = me >= 0 && settled.alive[me];
  const actor = boardRentActor(settled);
  const over = settled.phase === 'over';
  const dice = rolling ? tumble : view.dice;
  const card = drawnCard(settled);
  const focus = busy ? null : (settled.auction?.at ?? (settled.phase === 'buy' ? settled.pos[settled.turn] : null));
  const canRoll = playing && !busy && settled.phase === 'roll' && settled.turn === me && !settled.trade;
  const faces = [0, 1].map((i) => <DieFace key={i} value={dice?.[i] ?? 1} rolling={rolling} />);
  const close = () => setOpen(null);
  const dialogProps = { view: settled, name: nameOf, busy, onMove, onClose: close };

  return (
    <div className="br-table">
      <ul className="br-players" aria-label={t`Giocatori`}>
        {view.players.map((id, i) => (
          <li key={id}>
            <button
              className={`p${i} ${i === settled.turn && !over ? 'active' : ''} ${settled.alive[i] ? '' : 'out'}`}
              onClick={() => setOpen({ kind: 'estate', player: i })}
            >
              <Pawn player={i} />
              <span className="br-player-name">
                {id === you && name(id) !== t`Tu` ? t`${ph({ name: name(id) })} (tu)` : name(id)}
              </span>
              <b>{settled.alive[i] ? money(settled.cash[i]) : t`Fuori`}</b>
              {settled.jail[i] > 0 && (
                <span className="br-jailed" role="img" aria-label={t`In prigione`} title={t`In prigione`} />
              )}
            </button>
          </li>
        ))}
      </ul>

      <div className="br-board-wrap">
        <BoardRentBoard
          view={settled}
          pos={pos}
          name={nameOf}
          focus={focus}
          built={built ? [...built.levels.keys()] : []}
          onOpen={(at) => setOpen({ kind: 'deed', at })}
        >
          <div className="br-decks" aria-hidden>
            {(['chance', 'chest'] as const).map((deck) => (
              <span key={deck} className={`br-deck ${deck}`}>
                {deck === 'chance' ? <CircleQuestionMark /> : <Gift />}
                {deckName(deck)}
              </span>
            ))}
          </div>
          <div className="br-center">
            {!busy && card && (
              <span className={`br-drawn ${card.deck}`}>
                <b>{deckName(card.deck)}</b>
                {tr(BOARD_RENT_CARDS[card.deck][card.card].text)}
              </span>
            )}
          </div>
          {canRoll ? (
            <button className="br-dice" aria-label={t`Lancia i dadi`} onClick={() => onMove({ type: 'roll' })}>
              {faces}
            </button>
          ) : (
            <span className="br-dice">{faces}</span>
          )}
          {!busy && !over && seconds !== null && <TimerChip seconds={seconds} label={t`Tempo rimasto`} />}
        </BoardRentBoard>
        <div className="br-toasts">
          {paid && (
            <div className={`br-built br-paid ${paid.to === me ? 'in' : ''}`} role="status">
              <b>
                <HandCoins size={20} aria-hidden />
                {paid.player === me
                  ? t`Hai pagato ${ph({ amount: money(paid.amount) })} a ${ph({ name: nameOf(paid.to) })}`
                  : t`${ph({ name: nameOf(paid.player) })} ti ha pagato ${ph({ amount: money(paid.amount) })}`}
              </b>
              <span>
                <Pawn player={paid.player} /> → <Pawn player={paid.to} />{' '}
                {t`Affitto di ${ph({ square: squareName(paid.at) })}`}
              </span>
            </div>
          )}
          {built && (
            <div className="br-built" role="status">
              <b>
                <Pawn player={built.player} /> {t`${ph({ name: nameOf(built.player) })} ha costruito`}
              </b>
              {[...built.levels].map(([at, level]) => (
                <span key={at}>
                  {squareName(at)} <Buildings level={level} /> <small>{levelText(level)}</small>
                </span>
              ))}
            </div>
          )}
          {rentsUp && !built && (
            <div className="br-built" role="status">
              <b>
                <TrendingUp size={20} aria-hidden /> {rentsText(rentsUp.laps, rentsUp.times)}
              </b>
            </div>
          )}
        </div>
        {notice && (
          <BoardRentNotice
            key={notice.id}
            notice={notice}
            me={view.me}
            name={nameOf}
            over={view.phase === 'over'}
            onDone={dismiss}
          />
        )}
      </div>

      <div className="card br-panel">
        {(view.playedMs !== null || view.progressive) && (
          <div className="br-hud">
            {view.progressive && (
              <span className="br-times" title={t`Moltiplicatore degli affitti`}>
                <TrendingUp size={14} aria-hidden /> {t`Affitti ${ph({ times: timesText(boardRentTimes(settled)) })}`}
              </span>
            )}
            {view.playedMs !== null && <GameClock ms={view.playedMs} running={!ended} tick={tick} />}
          </div>
        )}
        {busy ? (
          <p className="status">
            {rolling
              ? t`I dadi rotolano…`
              : view.move?.player === me
                ? t`Ti muovi…`
                : t`${ph({ name: nameOf(view.move?.player ?? view.turn) })} si muove…`}
          </p>
        ) : (
          <Panel view={settled} nameOf={nameOf} onMove={onMove} onOpen={setOpen} />
        )}
        {playing && !over && (
          <div className="br-tools">
            <button className="btn small" onClick={() => setOpen({ kind: 'estate', player: me })}>
              <Building2 size={16} /> {t`Proprietà`}
            </button>
            <button className="btn small" onClick={() => setOpen({ kind: 'trade' })}>
              <ArrowLeftRight size={16} /> {t`Scambi`}
            </button>
            <button className="btn small" onClick={() => setOpen({ kind: 'build' })}>
              <Hammer size={16} /> {t`Costruisci`}
            </button>
          </div>
        )}
      </div>

      {settled.log.length > 0 && (
        <details className="card br-log">
          <summary>{t`Cosa è successo (${ph({ n: settled.log.length })})`}</summary>
          <ol aria-live="polite">
            {settled.log.toReversed().map(({ id, event }) => (
              <li key={id}>{eventText(event, nameOf)}</li>
            ))}
          </ol>
        </details>
      )}

      {open?.kind === 'deed' && <DeedDialog key="deed" {...dialogProps} at={open.at} />}
      {open?.kind === 'estate' && (
        <EstateDialog
          key="estate"
          {...dialogProps}
          player={open.player}
          onOpen={(at) => setOpen({ kind: 'deed', at })}
          onRaise={() => setOpen({ kind: 'raise' })}
        />
      )}
      {open?.kind === 'raise' && playing && !over && <RaiseDialog key="raise" {...dialogProps} />}
      {open?.kind === 'build' && <BuildDialog key="build" {...dialogProps} />}
      {open?.kind === 'dealt' && <DealtDialog key="dealt" {...dialogProps} />}
      {open?.kind === 'trade' && playing && !over && (
        <TradeDialog key="trade" {...dialogProps} counter={open.counter} />
      )}

      <TurnBanner
        current={actor === null ? null : view.players[actor]}
        // A spectator is nobody's turn: no message for them.
        you={you ?? 'watching'}
        idle={SLOW_IDLE}
        paused={busy}
        name={name}
        color={(id) => `var(--br-p${view.players.indexOf(id)})`}
        icon={(id) => <Pawn player={view.players.indexOf(id)} className="big" />}
      />
    </div>
  );
}

interface PanelProps {
  view: BoardRentView;
  nameOf: (player: number) => string;
  onMove: (move: BoardRentMove) => void;
  onOpen: (open: Open) => void;
}

/** What is going on, and the moves you can make now. */
function Panel({ view, nameOf, onMove, onOpen }: PanelProps) {
  const { me, phase, turn } = view;
  if (phase === 'over') {
    return (
      <p className="status done with-icon">
        {view.winner === me ? t`Hai vinto!` : t`Vince ${ph({ name: nameOf(view.winner!) })}!`} <PartyPopper size={20} />
      </p>
    );
  }
  if (view.trade) return <TradeOffer view={view} nameOf={nameOf} onMove={onMove} onOpen={onOpen} />;
  if (phase === 'auction') return <Auction view={view} nameOf={nameOf} onMove={onMove} />;

  const actor = boardRentActor(view)!;
  if (phase === 'debt') {
    const { player, to, amount } = view.debts[0];
    const who = to === null ? t`alla banca` : t`a ${ph({ name: nameOf(to) })}`;
    if (player !== me)
      return (
        <p className="status">{t`${ph({ name: nameOf(player) })} deve trovare ${ph({ amount: money(amount) })}…`}</p>
      );
    return (
      <>
        <p className="status">{t`Devi pagare ${ph({ amount: money(amount) })} ${who}`}</p>
        <p className="hint">
          {t`Ti mancano ${ph({ missing: money(amount - view.cash[me]) })}: vendi case o ipoteca. Puoi ricavare in tutto ${ph({ worth: money(boardRentWorth(view, me) - view.cash[me]) })}.`}
        </p>
        <button className="btn primary br-wide" onClick={() => onOpen({ kind: 'raise' })}>
          <HandCoins size={18} /> {t`Scegli cosa vendere o ipotecare`}
        </button>
      </>
    );
  }
  if (phase === 'buy') return <ForSale view={view} nameOf={nameOf} onMove={onMove} onOpen={onOpen} />;
  if (actor !== me) return <p className="status">{t`Tocca a ${ph({ name: nameOf(turn) })}…`}</p>;

  if (phase === 'end') {
    return (
      <>
        <p className="status">{t`Costruisci, scambia o passa il turno`}</p>
        <button className="btn primary br-wide" onClick={() => onMove({ type: 'end' })}>
          {t`Fine turno`}
        </button>
      </>
    );
  }
  const roll = (
    <button className="btn primary br-wide" onClick={() => onMove({ type: 'roll' })}>
      <Dices size={18} /> {t`Lancia i dadi`}
    </button>
  );
  if (!view.jail[me]) {
    return (
      <>
        <p className="status">{view.again ? t`Doppio: tira ancora!` : t`Tocca a te`}</p>
        {roll}
      </>
    );
  }
  return (
    <>
      <p className="status">{t`Sei in prigione`}</p>
      <p className="hint">
        {t`Esci con un doppio (tentativo ${ph({ n: view.jail[me] })} di ${ph({ tries: BOARD_RENT_JAIL_TRIES })}) o subito pagando.`}
      </p>
      {roll}
      <div className="br-buttons">
        <button
          className="btn"
          disabled={view.cash[me] < BOARD_RENT_JAIL_FEE}
          onClick={() => onMove({ type: 'payJail' })}
        >
          {t`Paga ${ph({ amount: money(BOARD_RENT_JAIL_FEE) })}`}
        </button>
        {view.freeCards[me].length > 0 && (
          <button className="btn" onClick={() => onMove({ type: 'useCard' })}>
            <KeyRound size={16} /> {t`Usa la carta`}
          </button>
        )}
      </div>
    </>
  );
}

/** The property for sale or at auction: name, price and rent. */
function MiniDeed({ at, children }: { at: number; children?: ReactNode }) {
  const sq = boardRentProperty(at);
  return (
    <div className="br-mini">
      <span className={`br-mini-strip ${sq.kind === 'street' ? `g-${sq.group}` : `k-${sq.kind}`}`} aria-hidden />
      <div>
        <b>{squareName(at)}</b>
        <small>{t`Prezzo: ${ph({ price: money(sq.price) })}`}</small>
        {sq.kind === 'street' && <small>{t`Rendita: ${ph({ rent: money(sq.rent[0]) })}`}</small>}
        {children}
      </div>
    </div>
  );
}

function ForSale({ view, nameOf, onMove, onOpen }: PanelProps) {
  const { turn, me } = view;
  const at = view.pos[turn];
  const { price } = boardRentProperty(at);
  if (turn !== me) {
    return (
      <>
        <MiniDeed at={at} />
        <p className="status">{t`${ph({ name: nameOf(turn) })} decide se comprare…`}</p>
      </>
    );
  }
  const short = view.cash[me] < price;
  return (
    <>
      <div className="br-sale">
        <MiniDeed at={at}>
          <button className="rules-link" onClick={() => onOpen({ kind: 'deed', at })}>
            {t`Vedi il contratto`}
          </button>
        </MiniDeed>
        <div className="br-sale-buttons">
          <button className="btn primary" disabled={short} onClick={() => onMove({ type: 'buy' })}>
            <ShoppingCart size={18} /> {t`Compra (${ph({ price: money(price) })})`}
          </button>
          <button className="btn" onClick={() => onMove({ type: 'auction' })}>
            <Gavel size={18} /> {t`Asta`}
          </button>
        </div>
      </div>
      {short && boardRentWorth(view, me) > view.cash[me] && (
        <>
          <p className="hint">{t`Ti mancano ${ph({ missing: money(price - view.cash[me]) })} per comprarla.`}</p>
          <button className="btn br-wide" onClick={() => onOpen({ kind: 'raise' })}>
            <HandCoins size={18} /> {t`Vendi o ipoteca altre proprietà`}
          </button>
        </>
      )}
    </>
  );
}

/** Raises offered by the buttons of an auction. */
const RAISES = [BOARD_RENT_MIN_RAISE, 50, 100];

function Auction({ view, nameOf, onMove }: Omit<PanelProps, 'onOpen'>) {
  const a = view.auction!;
  const { me } = view;
  const bidding = me >= 0 && a.active[me] && a.bidder !== me;
  const others = a.active.flatMap((on, i) => (on && i !== a.bidder ? [nameOf(i)] : []));
  return (
    <>
      <MiniDeed at={a.at} />
      <p className="status with-icon">
        <Gavel size={18} />
        {a.bidder === null
          ? t`Asta: nessuna offerta`
          : a.bidder === me
            ? t`La tua offerta: ${ph({ amount: money(a.bid) })}`
            : t`${ph({ name: nameOf(a.bidder) })} offre ${ph({ amount: money(a.bid) })}`}
      </p>
      {bidding ? (
        <>
          <div className="br-buttons">
            {RAISES.map((raise) => {
              const amount = a.bid + raise;
              return (
                <button
                  key={raise}
                  className="btn"
                  disabled={amount < boardRentNextBid(a) || amount > view.cash[me]}
                  onClick={() => onMove({ type: 'bid', amount })}
                >
                  {t`Offri ${ph({ amount: money(amount) })}`}
                </button>
              );
            })}
          </div>
          <button className="btn br-wide" onClick={() => onMove({ type: 'pass' })}>
            {t`Passa`}
          </button>
        </>
      ) : (
        <p className="hint">{t`Ancora in gara: ${ph({ names: others.join(', ') })}`}</p>
      )}
    </>
  );
}

function TradeOffer({ view, nameOf, onMove, onOpen }: PanelProps) {
  const { id, from, to, give, get, counters } = view.trade!;
  const { me } = view;
  return (
    <>
      <p className="status">
        {to === me
          ? counters
            ? t`${ph({ name: nameOf(from) })} rilancia`
            : t`${ph({ name: nameOf(from) })} ti propone uno scambio`
          : from === me
            ? t`Aspetti la risposta di ${ph({ name: nameOf(to) })}…`
            : t`${ph({ from: nameOf(from) })} propone uno scambio a ${ph({ to: nameOf(to) })}`}
      </p>
      <div className="br-trade-sides">
        {to === me ? (
          <>
            <Goods view={view} goods={give} title={t`Ricevi`} />
            <Goods view={view} goods={get} title={t`Dai`} />
          </>
        ) : (
          <>
            <Goods view={view} goods={give} title={from === me ? t`Dai` : t`Dà ${ph({ name: nameOf(from) })}`} />
            <Goods view={view} goods={get} title={from === me ? t`Ricevi` : t`Dà ${ph({ name: nameOf(to) })}`} />
          </>
        )}
      </div>
      {to === me && (
        <div className="br-buttons">
          <button className="btn primary" onClick={() => onMove({ type: 'answer', id, accept: true })}>
            {t`Accetta`}
          </button>
          <button className="btn" onClick={() => onMove({ type: 'answer', id, accept: false })}>
            {t`Rifiuta`}
          </button>
          {counters < BOARD_RENT_MAX_COUNTERS && (
            <button className="btn" onClick={() => onOpen({ kind: 'trade', counter: view.trade! })}>
              {t({ message: 'Rilancia', context: 'trade' })}
            </button>
          )}
        </div>
      )}
      {from === me && (
        <button className="btn br-wide" onClick={() => onMove({ type: 'cancelTrade' })}>
          {t`Ritira la proposta`}
        </button>
      )}
    </>
  );
}
