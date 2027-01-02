import { Form } from '@base-ui/react/form';
import { NumberField } from '@base-ui/react/number-field';
import { Radio } from '@base-ui/react/radio';
import { RadioGroup } from '@base-ui/react/radio-group';
import { ph, plural, t } from '@lingui/core/macro';
import {
  BOARD_RENT_JAIL_FEE,
  BOARD_RENT_JAIL_TRIES,
  BOARD_RENT_MAX_COUNTERS,
  BOARD_RENT_MIN_RAISE,
  BOARD_RENT_COLORS,
  boardRentActor,
  boardRentCanWrite,
  boardRentDrawError,
  boardRentLook,
  boardRentNextBid,
  boardRentPawns,
  boardRentProperty,
  boardRentTimes,
  boardRentWorth,
  type BoardRentEvent,
  type BoardRentLook,
  type BoardRentMove,
  type BoardRentTrade,
  type BoardRentView,
  type PlayerId,
} from '@veroplay/shared';
import {
  ArrowLeftRight,
  Building2,
  Dices,
  Gavel,
  Hammer,
  HandCoins,
  Flag,
  Handshake,
  KeyRound,
  MessageCircleMore,
  PartyPopper,
  ShoppingCart,
  TrendingUp,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Seats } from '../../components/Seats';
import { DieFace, useTumble } from '../../components/dice';
import { GameClock } from '../../components/GameClock';
import { TimerChip, useCountdown } from '../../components/TimerChip';
import { SLOW_IDLE, TurnBanner } from '../../components/TurnBanner';
import { useReportBusy } from '../../components/useEndShown';
import { tr } from '../../i18n';
import { BoardRentBoard, Buildings, colorName, LooksContext, Pawn } from './BoardRentBoard';
import {
  BuildDialog,
  DealtDialog,
  DeedDialog,
  EstateDialog,
  Goods,
  RaiseDialog,
  RedeemDialog,
  TradeDialog,
} from './BoardRentDialogs';
import { BoardRentNotice } from './BoardRentNotice';
import { eventText, rentsText, timesText } from './log';
import { SkinContext, skinOf, useSkin } from './skins';
import { eventMoment, loadThemeSounds, playThemeSound, type BoardRentSounds } from './sounds';
import { BOARD_RENT_BUILT_MS, BOARD_RENT_PAID_MS, BOARD_RENT_RENTS_MS } from './timing';
import { useMoveAnimation } from './useMoveAnimation';
import { Button } from '../../components/ui/Button';
import './boardrent.css';

interface Props {
  view: BoardRentView;
  name: (id: PlayerId) => string;
  /** The player on this device, null for spectators. */
  you: PlayerId | null;
  onMove: (move: BoardRentMove) => void;
  /** Tells the other players that you are preparing an offer, or no longer; missing against the CPU. */
  onWriting?: (on: boolean) => void;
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
  | { kind: 'redeem' }
  | { kind: 'draw' | 'resign' }
  | { kind: 'trade'; counter?: BoardRentTrade };

/** Plays the sound of the last new event. */
function useEventSounds({ log, seq }: BoardRentView, sounds: BoardRentSounds) {
  const heard = useRef(seq);
  useEffect(() => {
    const fresh = log.filter((l) => l.id > heard.current);
    heard.current = seq;
    const moment = fresh.map((l) => eventMoment(l.event)).findLast((m) => m !== undefined);
    if (moment) playThemeSound(sounds[moment]);
  }, [log, seq, sounds]);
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

type NewsEvent = Extract<BoardRentEvent, { kind: 'rents' | 'drawRefused' }>;

/** News for everyone (the rents have grown, a draw was refused): shown for a while, without stopping the game. */
function useNews({ log, seq }: BoardRentView) {
  const [seen, setSeen] = useState(seq);
  const [shown, setShown] = useState<NewsEvent | null>(null);
  const fresh = log.findLast((l) => l.id > seen && (l.event.kind === 'rents' || l.event.kind === 'drawRefused'));
  if (seq !== seen) {
    setSeen(seq);
    if (fresh) setShown(fresh.event as NewsEvent);
    else if (seq < seen) setShown(null);
  }
  useEffect(() => {
    if (!shown) return;
    const id = setTimeout(() => setShown(null), BOARD_RENT_RENTS_MS);
    return () => clearTimeout(id);
  }, [shown]);
  return shown;
}

/** `dice`: those thrown again for this rent, if a card said so. */
type PaidRent = Extract<BoardRentEvent, { kind: 'rent' }> & { dice?: [number, number] };

/** The last rent you have paid or collected: shown for a while, without stopping the game. */
function usePaid({ log, seq, me }: BoardRentView) {
  const [seen, setSeen] = useState(seq);
  const [shown, setShown] = useState<{ id: number; event: PaidRent } | null>(null);
  if (seq !== seen) {
    const at = log.findLastIndex(
      (l) => l.id > seen && l.event.kind === 'rent' && (l.event.player === me || l.event.to === me),
    );
    setSeen(seq);
    const before = log[at - 1]?.event;
    const dice = before?.kind === 'throw' ? before.dice : undefined;
    if (at >= 0) setShown({ id: log[at].id, event: { ...(log[at].event as PaidRent), dice } });
    else if (seq < seen) setShown(null);
  }
  useEffect(() => {
    if (!shown) return;
    const id = setTimeout(() => setShown(null), BOARD_RENT_PAID_MS);
    return () => clearTimeout(id);
  }, [shown]);
  return shown?.event ?? null;
}

/** Wait before telling the others again, if the first message got lost (e.g. offline for a moment). */
const WRITING_RETRY_MS = 3000;

/**
 * Tells the others that you are preparing an offer, for as long as `on` is true.
 * Every move clears it on the server: it is sent again if you are still at it.
 */
function useWriting(view: BoardRentView, on: boolean, onWriting: Props['onWriting']) {
  const wanted = on && boardRentCanWrite(view, view.me);
  const told = view.writing?.includes(view.me) ?? false;
  const send = useRef(onWriting);
  useEffect(() => {
    send.current = onWriting;
  });
  useEffect(() => {
    if (wanted === told) return;
    const tell = () => send.current?.(wanted);
    tell();
    const id = setInterval(tell, WRITING_RETRY_MS);
    return () => clearInterval(id);
  }, [wanted, told]);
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
export function BoardRentTable({
  view,
  name,
  you,
  onMove,
  onWriting,
  tick,
  onBusy,
  ended = view.phase === 'over',
}: Props) {
  const skin = skinOf(view.theme);
  const { money, price, squareName, deckName, cardText, decks, words, sounds, jail: Jail } = skin;
  const { rolling, busy, settled, pos, notice, dismiss } = useMoveAnimation(view, sounds);
  useReportBusy(busy, onBusy);
  useEffect(() => loadThemeSounds(sounds), [sounds]);
  useEventSounds(settled, sounds);
  const built = useBuilt(settled);
  const news = useNews(settled);
  const paid = usePaid(settled);
  const tumble = useTumble(rolling, 2);
  const seconds = useCountdown(view.timeLeft, tick);
  const [open, setOpen] = useState<Open | null>(null);
  // Who got which properties is shown once, after the pawns are chosen (in a rematch too).
  const [dealtSeen, setDealtSeen] = useState(false);
  const [lastSeq, setLastSeq] = useState(view.seq);
  if (view.seq !== lastSeq) {
    setLastSeq(view.seq);
    if (view.seq < lastSeq) setDealtSeen(false);
  }
  if (!dealtSeen && view.phase !== 'pick' && view.rolls === 0 && view.log.some((l) => l.event.kind === 'dealt')) {
    setDealtSeen(true);
    setOpen({ kind: 'dealt' });
  }

  // Looking at the trades out of your turn, or with an offer that is gone, isn't preparing one.
  const trading = open?.kind === 'trade' && open.counter?.id === view.trade?.id;
  /** The bid you are writing a raise for: a new one closes the raise. */
  const [raising, setRaising] = useState<number | null>(null);
  useWriting(view, view.auction ? raising === view.auction.bid : trading, onWriting);

  const nameOf = (i: number) => name(view.players[i]);
  const { me } = settled;
  const playing = me >= 0 && settled.alive[me];
  const actor = boardRentActor(settled);
  const over = settled.phase === 'over';
  const canOfferDraw = playing && !busy && boardRentDrawError(settled, me) === null;
  // Closed for good, not hidden: it must not come back by itself under a finger.
  if (open?.kind === 'draw' && !canOfferDraw) setOpen(null);
  const dice = rolling ? tumble : view.dice;
  const card = drawnCard(settled);
  const focus = busy ? null : (settled.auction?.at ?? (settled.phase === 'buy' ? settled.pos[settled.turn] : null));
  const canRoll =
    playing && !busy && settled.phase === 'roll' && settled.turn === me && !settled.trade && !settled.draw;
  const faces = [0, 1].map((i) => <DieFace key={i} value={dice?.[i] ?? 1} rolling={rolling} />);
  const close = () => setOpen(null);
  const dialogProps = { view: settled, name: nameOf, busy, onMove, onClose: close };

  const looks = view.players.map((_, i) => boardRentLook(view, i));
  return (
    <SkinContext value={skin}>
      <LooksContext value={looks}>
        <div className={`br-table ${skin.className}`}>
          <div className="br-players">
            <Seats
              seats={view.players.map((id, i) => ({
                id,
                color: `var(--br-p${looks[i].color})`,
                active: i === settled.turn && !over,
                out: !settled.alive[i],
                icon: <Pawn player={i} look={looks[i]} />,
                value: settled.alive[i] ? price(settled.cash[i]) : t`Out`,
                tag: (settled.jail[i] > 0 || isWriting(settled, i)) && (
                  <>
                    {isWriting(settled, i) && (
                      <span
                        className="with-icon br-writing"
                        role="img"
                        aria-label={t`Preparing an offer`}
                        title={t`Preparing an offer`}
                      >
                        <MessageCircleMore size={16} />
                      </span>
                    )}
                    {settled.jail[i] > 0 && (
                      <span
                        className={Jail ? 'with-icon' : 'br-jailed'}
                        role="img"
                        aria-label={words.inJail()}
                        title={words.inJail()}
                      >
                        {Jail && <Jail size={16} />}
                      </span>
                    )}
                  </>
                ),
              }))}
              name={name}
              you={you}
              keepGrid
              onSelect={(player) => setOpen({ kind: 'estate', player })}
            />
          </div>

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
                {(['chance', 'chest'] as const).map((deck) => {
                  const Icon = decks[deck];
                  return (
                    <span key={deck} className={`br-deck ${deck}`}>
                      <Icon />
                      {deckName(deck)}
                    </span>
                  );
                })}
              </div>
              <div className="br-center">
                {!busy && card && (
                  <span className={`br-drawn ${card.deck}`}>
                    <b>{deckName(card.deck)}</b>
                    {cardText(card.deck, card.card)}
                  </span>
                )}
              </div>
              {canRoll ? (
                <Button className="br-dice" aria-label={t`Roll the dice`} onClick={() => onMove({ type: 'roll' })}>
                  {faces}
                </Button>
              ) : (
                <span className="br-dice">{faces}</span>
              )}
              {!busy && !over && seconds !== null && <TimerChip seconds={seconds} label={t`Time left`} />}
            </BoardRentBoard>
            <div className="br-toasts">
              {paid && (
                <div className={`br-built br-paid ${paid.to === me ? 'in' : ''}`} role="status">
                  <b>
                    <HandCoins size={20} aria-hidden />
                    {paid.player === me
                      ? t`You paid ${ph({ amount: money(paid.amount) })} to ${ph({ name: nameOf(paid.to) })}`
                      : t`${ph({ name: nameOf(paid.player) })} paid you ${ph({ amount: money(paid.amount) })}`}
                  </b>
                  <span>
                    <Pawn player={paid.player} /> → <Pawn player={paid.to} />{' '}
                    {t`Rent for ${ph({ square: squareName(paid.at) })}`}
                  </span>
                  {paid.dice && (
                    <span>
                      <Dices size={18} aria-hidden />
                      {t`Dice thrown again: ${ph({ a: paid.dice[0] })}+${ph({ b: paid.dice[1] })}`}
                    </span>
                  )}
                </div>
              )}
              {built && (
                <div className="br-built" role="status">
                  <b>
                    <Pawn player={built.player} /> {t`${ph({ name: nameOf(built.player) })} has built`}
                  </b>
                  {[...built.levels].map(([at, level]) => (
                    <span key={at}>
                      {squareName(at)} <Buildings level={level} /> <small>{words.level(level)}</small>
                    </span>
                  ))}
                </div>
              )}
              {news && !built && (
                <div className="br-built" role="status">
                  <b>
                    {news.kind === 'rents' ? (
                      <>
                        <TrendingUp size={20} aria-hidden /> {rentsText(news.laps, news.times)}
                      </>
                    ) : (
                      <>
                        <Handshake size={20} aria-hidden /> {t`Draw refused: the game goes on`}
                      </>
                    )}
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
                  <span className="br-times" title={t`Rent multiplier`}>
                    <TrendingUp size={14} aria-hidden /> {t`Rents ${ph({ times: timesText(boardRentTimes(settled)) })}`}
                  </span>
                )}
                {view.playedMs !== null && <GameClock ms={view.playedMs} running={!ended} tick={tick} />}
              </div>
            )}
            {busy ? (
              <p className="status">
                {rolling
                  ? t`The dice are rolling…`
                  : view.move?.player === me
                    ? t`You're moving…`
                    : t`${ph({ name: nameOf(view.move?.player ?? view.turn) })} is moving…`}
              </p>
            ) : (
              <Panel view={settled} nameOf={nameOf} onMove={onMove} onOpen={setOpen} onRaising={setRaising} />
            )}
            {playing && !over && (
              <div className="br-tools">
                <Button className="btn small" onClick={() => setOpen({ kind: 'estate', player: me })}>
                  <Building2 size={16} /> {t`Properties`}
                </Button>
                <Button className="btn small" onClick={() => setOpen({ kind: 'trade' })}>
                  <ArrowLeftRight size={16} /> {t`Trades`}
                </Button>
                <Button className="btn small" onClick={() => setOpen({ kind: 'build' })}>
                  <Hammer size={16} /> {t`Build`}
                </Button>
                {settled.phase !== 'pick' && (
                  <Button
                    className="btn small"
                    disabled={!canOfferDraw}
                    title={tr(boardRentDrawError(settled, me) ?? '')}
                    onClick={() => setOpen({ kind: 'draw' })}
                  >
                    <Handshake size={16} /> {t({ message: 'Offer a draw', context: 'boardrent' })}
                  </Button>
                )}
                {settled.phase !== 'pick' && (
                  <Button className="btn small" onClick={() => setOpen({ kind: 'resign' })}>
                    <Flag size={16} /> {t`Resign`}
                  </Button>
                )}
              </div>
            )}
          </div>

          {settled.log.length > 0 && (
            <details className="card br-log">
              <summary>{t`What happened (${ph({ n: settled.log.length })})`}</summary>
              <ol aria-live="polite">
                {settled.log.toReversed().map(({ id, event }) => (
                  <li key={id}>{eventText(event, nameOf, skin)}</li>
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
              onRedeem={() => setOpen({ kind: 'redeem' })}
            />
          )}
          {open?.kind === 'redeem' && playing && !over && <RedeemDialog key="redeem" {...dialogProps} />}
          {open?.kind === 'raise' && playing && !over && <RaiseDialog key="raise" {...dialogProps} />}
          {open?.kind === 'build' && <BuildDialog key="build" {...dialogProps} />}
          {open?.kind === 'dealt' && <DealtDialog key="dealt" {...dialogProps} />}
          {open?.kind === 'trade' && playing && !over && (
            <TradeDialog key="trade" {...dialogProps} counter={open.counter} />
          )}
          {open?.kind === 'draw' && canOfferDraw && (
            <ConfirmDialog
              question={t`Offer a draw to the others? If most players agree, the game ends with no winner.`}
              yes={t({ message: 'Offer a draw', context: 'boardrent' })}
              onYes={() => {
                close();
                onMove({ type: 'offerDraw' });
              }}
              onNo={close}
            />
          )}

          {open?.kind === 'resign' && playing && !over && (
            <ConfirmDialog
              question={
                settled.alive.filter(Boolean).length > 2
                  ? t`Do you really want to resign? You lose, and the others go on without you.`
                  : t`Do you really want to resign? The game ends and your opponents win.`
              }
              yes={t`Resign`}
              onYes={() => {
                close();
                onMove({ type: 'resign' });
              }}
              onNo={close}
            />
          )}

          <TurnBanner
            current={actor === null ? null : view.players[actor]}
            // A spectator is nobody's turn: no message for them.
            you={you ?? 'watching'}
            idle={SLOW_IDLE}
            paused={busy}
            name={name}
            color={(id) => `var(--br-p${boardRentLook(view, view.players.indexOf(id)).color})`}
            icon={(id) => <Pawn player={view.players.indexOf(id)} className="big" />}
          />
        </div>
      </LooksContext>
    </SkinContext>
  );
}

/** Is another player preparing an offer (or holding an auction to raise)? */
const isWriting = (view: BoardRentView, player: number) =>
  player !== view.me && (view.auction?.holder === player || !!view.writing?.includes(player));

/** What another player is preparing, so nobody thinks they are away. */
function Writing({ children }: { children: ReactNode }) {
  return (
    <p className="hint with-icon br-writing" role="status">
      <MessageCircleMore size={16} aria-hidden /> {children}
    </p>
  );
}

interface PanelProps {
  view: BoardRentView;
  nameOf: (player: number) => string;
  onMove: (move: BoardRentMove) => void;
  onOpen: (open: Open) => void;
}

/** What is going on, and the moves you can make now. */
function Panel({ view, nameOf, onMove, onOpen, onRaising }: PanelProps & { onRaising: (bid: number | null) => void }) {
  const { money, words } = useSkin();
  const { me, phase, turn } = view;
  if (phase === 'over') {
    return (
      <p className="status done with-icon">
        {view.winner === null
          ? t({ message: 'Draw!', context: 'boardrent' })
          : view.winner === me
            ? t`You won!`
            : t`${ph({ name: nameOf(view.winner) })} wins!`}{' '}
        {view.winner === null ? <Handshake size={20} /> : <PartyPopper size={20} />}
      </p>
    );
  }
  if (phase === 'pick') return <Picker key={String(view.ready?.[me])} view={view} nameOf={nameOf} onMove={onMove} />;
  if (view.draw) return <DrawOffer view={view} nameOf={nameOf} onMove={onMove} />;
  if (view.trade) return <TradeOffer view={view} nameOf={nameOf} onMove={onMove} onOpen={onOpen} />;
  if (phase === 'auction') return <Auction view={view} nameOf={nameOf} onMove={onMove} onRaising={onRaising} />;

  const actor = boardRentActor(view)!;
  if (phase === 'debt') {
    const { player, to, amount } = view.debts[0];
    const who = to === null ? t`to the bank` : t`to ${ph({ name: nameOf(to) })}`;
    if (player !== me)
      return (
        <p className="status">{t`${ph({ name: nameOf(player) })} has to find ${ph({ amount: money(amount) })}…`}</p>
      );
    return (
      <>
        <p className="status">{t`You have to pay ${ph({ amount: money(amount) })} ${who}`}</p>
        <p className="hint">
          {words.debtHint(money(amount - view.cash[me]), money(boardRentWorth(view, me) - view.cash[me]))}
        </p>
        <Button className="btn primary br-wide" onClick={() => onOpen({ kind: 'raise' })}>
          <HandCoins size={18} /> {t`Choose what to sell or mortgage`}
        </Button>
      </>
    );
  }
  if (phase === 'buy') return <ForSale view={view} nameOf={nameOf} onMove={onMove} onOpen={onOpen} />;
  if (actor !== me) {
    return (
      <>
        <p className="status">{t`${ph({ name: nameOf(turn) })}'s turn…`}</p>
        {isWriting(view, turn) && <Writing>{t`${ph({ name: nameOf(turn) })} is preparing a trade…`}</Writing>}
      </>
    );
  }

  if (phase === 'end') {
    return (
      <>
        <p className="status">{t`Build, trade or end your turn`}</p>
        <Button className="btn primary br-wide" onClick={() => onMove({ type: 'end' })}>
          {t`End turn`}
        </Button>
      </>
    );
  }
  const roll = (
    <Button className="btn primary br-wide" onClick={() => onMove({ type: 'roll' })}>
      <Dices size={18} /> {t`Roll the dice`}
    </Button>
  );
  if (!view.jail[me]) {
    return (
      <>
        <p className="status">{view.again ? t`Double: roll again!` : t`Your turn`}</p>
        {roll}
      </>
    );
  }
  return (
    <>
      <p className="status">{words.youInJail()}</p>
      <p className="hint">
        {t`Get out with a double (try ${ph({ n: view.jail[me] })} of ${ph({ tries: BOARD_RENT_JAIL_TRIES })}) or right away by paying.`}
      </p>
      {roll}
      <div className="br-buttons">
        <Button
          className="btn"
          disabled={view.cash[me] < BOARD_RENT_JAIL_FEE}
          onClick={() => onMove({ type: 'payJail' })}
        >
          {t`Pay ${ph({ amount: money(BOARD_RENT_JAIL_FEE) })}`}
        </Button>
        {view.freeCards[me].length > 0 && (
          <Button className="btn" onClick={() => onMove({ type: 'useCard' })}>
            <KeyRound size={16} /> {t`Use the card`}
          </Button>
        )}
      </div>
    </>
  );
}

/** The property for sale or at auction: name, price and rent. */
function MiniDeed({ at, children }: { at: number; children?: ReactNode }) {
  const { money, squareName } = useSkin();
  const sq = boardRentProperty(at);
  return (
    <div className="br-mini">
      <span className={`br-mini-strip ${sq.kind === 'street' ? `g-${sq.group}` : `k-${sq.kind}`}`} aria-hidden />
      <div>
        <b>{squareName(at)}</b>
        <small>{t`Price: ${ph({ price: money(sq.price) })}`}</small>
        {sq.kind === 'street' && <small>{t`Rent: ${ph({ rent: money(sq.rent[0]) })}`}</small>}
        {children}
      </div>
    </div>
  );
}

function ForSale({ view, nameOf, onMove, onOpen }: PanelProps) {
  const { money } = useSkin();
  const { turn, me } = view;
  const at = view.pos[turn];
  const { price } = boardRentProperty(at);
  if (turn !== me) {
    return (
      <>
        <MiniDeed at={at} />
        <p className="status">{t`${ph({ name: nameOf(turn) })} is deciding whether to buy…`}</p>
      </>
    );
  }
  const short = view.cash[me] < price;
  return (
    <>
      <div className="br-sale">
        <MiniDeed at={at}>
          <Button className="rules-link" onClick={() => onOpen({ kind: 'deed', at })}>
            {t`See the contract`}
          </Button>
        </MiniDeed>
        <div className="br-sale-buttons">
          <Button className="btn primary" disabled={short} onClick={() => onMove({ type: 'buy' })}>
            <ShoppingCart size={18} /> {t`Buy (${ph({ price: money(price) })})`}
          </Button>
          <Button className="btn" onClick={() => onMove({ type: 'auction' })}>
            <Gavel size={18} /> {t`Auction`}
          </Button>
        </div>
      </div>
      {short && boardRentWorth(view, me) > view.cash[me] && (
        <>
          <p className="hint">{t`You are ${ph({ missing: money(price - view.cash[me]) })} short to buy it.`}</p>
          <Button className="btn br-wide" onClick={() => onOpen({ kind: 'raise' })}>
            <HandCoins size={18} /> {t`Sell or mortgage other properties`}
          </Button>
        </>
      )}
    </>
  );
}

/** Raises offered by the buttons of an auction. */
const RAISES = [BOARD_RENT_MIN_RAISE, 50, 100];

function Auction({
  view,
  nameOf,
  onMove,
  onRaising,
}: Omit<PanelProps, 'onOpen'> & { onRaising: (bid: number | null) => void }) {
  const { money } = useSkin();
  const a = view.auction!;
  const { me } = view;
  const bidding = me >= 0 && a.active[me] && a.bidder !== me;
  const others = a.active.flatMap((on, i) => (on && i !== a.bidder ? [nameOf(i)] : []));
  const holder = a.holder ?? null;
  const least = boardRentNextBid(a);
  const [raise, setRaise] = useState<number | null>(null);
  // A new bid closes the raise being written.
  const [bid, setBid] = useState(a.bid);
  if (bid !== a.bid) {
    setBid(a.bid);
    setRaise(null);
  }
  const raising = raise === null ? null : a.bid;
  useEffect(() => {
    onRaising(raising);
    return () => onRaising(null);
  }, [raising, onRaising]);
  /** Writes a raise: the time stops for the others, if nobody else has stopped it. */
  const startRaise = () => {
    setRaise(Math.min(least, view.cash[me]));
    if (holder === null && !a.held?.[me]) onMove({ type: 'hold' });
  };
  const stopRaise = () => {
    setRaise(null);
    if (holder === me) onMove({ type: 'release' });
  };
  return (
    <>
      <MiniDeed at={a.at} />
      <p className="status with-icon">
        <Gavel size={18} />
        {a.bidder === null
          ? t`Auction: no bids`
          : a.bidder === me
            ? t`Your bid: ${ph({ amount: money(a.bid) })}`
            : t`${ph({ name: nameOf(a.bidder) })} bids ${ph({ amount: money(a.bid) })}`}
      </p>
      {view.players.map(
        (id, i) => isWriting(view, i) && <Writing key={id}>{t`${ph({ name: nameOf(i) })} is raising…`}</Writing>,
      )}
      {bidding && raise !== null ? (
        <Form
          className="br-raise-bid"
          onSubmit={(e) => {
            e.preventDefault();
            onMove({ type: 'bid', amount: raise });
          }}
        >
          <NumberField.Root
            className="contents"
            min={least}
            max={view.cash[me]}
            // Out of range the button is off, and says how much was written.
            allowOutOfRange
            step={BOARD_RENT_MIN_RAISE}
            format={{ useGrouping: false, maximumFractionDigits: 0 }}
            value={raise}
            onValueChange={(n) => setRaise(Math.floor(n ?? 0))}
          >
            <NumberField.Decrement
              className="br-step"
              disabled={raise - BOARD_RENT_MIN_RAISE < least}
              aria-label={t`Less`}
            >
              −
            </NumberField.Decrement>
            <NumberField.Input aria-label={t`Your bid`} />
            <NumberField.Increment
              className="br-step"
              disabled={raise + BOARD_RENT_MIN_RAISE > view.cash[me]}
              aria-label={t`More`}
            >
              +
            </NumberField.Increment>
          </NumberField.Root>
          <Button type="submit" className="btn primary" disabled={raise < least || raise > view.cash[me]}>
            {t`Bid ${ph({ amount: money(raise) })}`}
          </Button>
          <Button className="btn" onClick={stopRaise}>
            {t`Cancel`}
          </Button>
        </Form>
      ) : bidding ? (
        <>
          <div className="br-buttons">
            {RAISES.map((step) => {
              const amount = a.bid + step;
              return (
                <Button
                  key={step}
                  className="btn"
                  disabled={
                    amount < boardRentNextBid(a) || amount > view.cash[me] || (holder !== null && holder !== me)
                  }
                  onClick={() => onMove({ type: 'bid', amount })}
                >
                  {t`Bid ${ph({ amount: money(amount) })}`}
                </Button>
              );
            })}
          </div>
          <div className="br-buttons">
            <Button
              className="btn"
              disabled={least > view.cash[me] || (holder !== null && holder !== me)}
              onClick={startRaise}
            >
              {t`Raise…`}
            </Button>
            <Button className="btn" onClick={() => onMove({ type: 'pass' })}>
              {t`Pass`}
            </Button>
          </div>
        </>
      ) : (
        <p className="hint">{t`Still bidding: ${ph({ names: others.join(', ') })}`}</p>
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
            ? t`${ph({ name: nameOf(from) })} makes a counter-offer`
            : t`${ph({ name: nameOf(from) })} proposes a trade to you`
          : from === me
            ? t`Waiting for ${ph({ name: nameOf(to) })} to answer…`
            : t`${ph({ from: nameOf(from) })} proposes a trade to ${ph({ to: nameOf(to) })}`}
      </p>
      {isWriting(view, to) && <Writing>{t`${ph({ name: nameOf(to) })} is preparing a counter-offer…`}</Writing>}
      <div className="br-trade-sides">
        {to === me ? (
          <>
            <Goods view={view} goods={give} title={t`You get`} />
            <Goods view={view} goods={get} title={t`You give`} />
          </>
        ) : (
          <>
            <Goods
              view={view}
              goods={give}
              title={from === me ? t`You give` : t`${ph({ name: nameOf(from) })} gives`}
            />
            <Goods view={view} goods={get} title={from === me ? t`You get` : t`${ph({ name: nameOf(to) })} gives`} />
          </>
        )}
      </div>
      {to === me && (
        <div className="br-buttons">
          <Button className="btn primary" onClick={() => onMove({ type: 'answer', id, accept: true })}>
            {t`Accept`}
          </Button>
          <Button className="btn" onClick={() => onMove({ type: 'answer', id, accept: false })}>
            {t`Decline`}
          </Button>
          {counters < BOARD_RENT_MAX_COUNTERS && (
            <Button className="btn" onClick={() => onOpen({ kind: 'trade', counter: view.trade! })}>
              {t({ message: 'Counter-offer', context: 'trade' })}
            </Button>
          )}
        </div>
      )}
      {from === me && (
        <Button className="btn br-wide" onClick={() => onMove({ type: 'cancelTrade' })}>
          {t`Withdraw the offer`}
        </Button>
      )}
    </>
  );
}

/** Choosing pawn and colour, before the first roll. */
function Picker({ view, nameOf, onMove }: Omit<PanelProps, 'onOpen'>) {
  const { pawns } = useSkin();
  const { me } = view;
  const look = boardRentLook(view, me);
  const setLook = (next: BoardRentLook) => onMove({ type: 'look', ...next });
  const waiting = view.players.flatMap((_, i) => (view.ready?.[i] ? [] : [nameOf(i)]));
  if (me < 0 || view.ready?.[me])
    return <p className="status">{t`Waiting for ${ph({ names: waiting.join(', ') })} to choose…`}</p>;
  /** Who has taken it among the others, even one still choosing. */
  const owner = (key: keyof BoardRentLook, value: number) =>
    view.players.findIndex((_, i) => i !== me && boardRentLook(view, i)[key] === value);
  /** One row of choices: the free ones stand out, the taken ones show who has them. */
  const choices = (key: keyof BoardRentLook, count: number, label: string, name: (n: number) => string) => {
    const free = Array.from({ length: count }, (_, n) => n).filter((n) => owner(key, n) < 0).length;
    return (
      <fieldset className="br-pick">
        <legend>
          {label} · {plural(free, { one: '# available', other: '# available' })}
        </legend>
        <RadioGroup
          className="br-pick-row"
          aria-label={label}
          value={look[key]}
          onValueChange={(n) => setLook({ ...look, [key]: n })}
        >
          {Array.from({ length: count }, (_, n) => {
            const by = owner(key, n);
            const title = by < 0 ? name(n) : t`${ph({ choice: name(n) })}: taken by ${ph({ name: nameOf(by) })}`;
            return (
              <Radio.Root
                key={n}
                value={n}
                disabled={by >= 0}
                title={title}
                aria-label={title}
                className={by < 0 ? 'br-choice' : 'br-choice taken'}
              >
                {key === 'pawn' ? (
                  <Pawn player={me} look={{ pawn: n, color: look.color }} />
                ) : (
                  <span className={`br-color p${n}`} />
                )}
                {by >= 0 && <Pawn player={by} look={boardRentLook(view, by)} className="br-taken-by" />}
              </Radio.Root>
            );
          })}
        </RadioGroup>
      </fieldset>
    );
  };
  return (
    <>
      <p className="status with-icon">
        <Pawn player={me} look={look} className="big" /> {t`Choose pawn and colour`}
      </p>
      {choices('pawn', boardRentPawns(view), t`Pawn`, (n) => pawns[n].name())}
      {choices('color', BOARD_RENT_COLORS, t`Colour`, colorName)}
      <Button className="btn primary br-wide" onClick={() => onMove({ type: 'ready' })}>
        {t`Confirm`}
      </Button>
    </>
  );
}

/** A draw offered to everyone. */
function DrawOffer({ view, nameOf, onMove }: Omit<PanelProps, 'onOpen'>) {
  const { from, accepted } = view.draw!;
  const [accepting, setAccepting] = useState(false);
  const { me } = view;
  const asked = me >= 0 && me !== from && view.alive[me] && accepted[me] === null;
  const waiting = accepted.flatMap((a, i) => (a === null && i !== from && view.alive[i] ? [nameOf(i)] : []));
  return (
    <>
      <p className="status with-icon">
        <Handshake size={18} />
        {from === me ? t`You offered a draw` : t`${ph({ name: nameOf(from) })} offers a draw`}
      </p>
      {asked ? (
        <div className="br-buttons">
          <Button className="btn primary" onClick={() => setAccepting(true)}>
            {t`Accept`}
          </Button>
          <Button className="btn" onClick={() => onMove({ type: 'answerDraw', accept: false })}>
            {t`Decline`}
          </Button>
        </div>
      ) : (
        <p className="hint">{t`Waiting for ${ph({ names: waiting.join(', ') })} to answer…`}</p>
      )}
      {asked && accepting && (
        <ConfirmDialog
          question={t`Accept the draw? If most players agree, the game ends with no winner.`}
          yes={t`Accept`}
          onYes={() => {
            setAccepting(false);
            onMove({ type: 'answerDraw', accept: true });
          }}
          onNo={() => setAccepting(false)}
        />
      )}
    </>
  );
}
