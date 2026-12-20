import { ph, plural, t } from '@lingui/core/macro';
import {
  BOARD_RENT_GROUPS,
  BOARD_RENT_HOTEL,
  BOARD_RENT_STATION_RENT,
  BOARD_RENT_UTILITY_RENT,
  boardRentDue,
  boardRentEstateError,
  boardRentGroupBuilt,
  boardRentHasGroup,
  boardRentJailed,
  boardRentMortgage,
  boardRentOwned,
  boardRentProperty,
  boardRentRedeemAll,
  boardRentRedeemCost,
  boardRentScaled,
  boardRentSell,
  boardRentSiblings,
  boardRentTimes,
  boardRentTradeError,
  boardRentWorth,
  type BoardRentEstate,
  type BoardRentGoods,
  type BoardRentMove,
  type BoardRentSale,
  type BoardRentTrade,
  type BoardRentView,
} from '@veroplay/shared';
import { ArrowLeftRight, Hammer, HandCoins, KeyRound, X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { tr } from '../../i18n';
import { Buildings, money, Pawn, squareName } from './BoardRentBoard';
import { timesText } from './log';

interface DialogProps {
  title: string;
  className?: string;
  onClose: () => void;
  children: ReactNode;
}

function Dialog({ title, className = '', onClose, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog
      ref={ref}
      className={`modal br-dialog ${className}`}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current.close()}
    >
      <div className="rules-head">
        <h2>{title}</h2>
        <button className="icon-btn" onClick={() => ref.current?.close()} aria-label={t`Chiudi`}>
          <X size={18} />
        </button>
      </div>
      {children}
    </dialog>
  );
}

interface TableProps {
  view: BoardRentView;
  name: (player: number) => string;
  /** No moves while the pawn is moving. */
  busy: boolean;
  onMove: (move: BoardRentMove) => void;
  onClose: () => void;
}

/** The small coloured mark of a property in the lists. */
function Swatch({ at }: { at: number }) {
  const sq = boardRentProperty(at);
  return <span className={`br-swatch ${sq.kind === 'street' ? `g-${sq.group}` : `k-${sq.kind}`}`} aria-hidden />;
}

/** A row of the rents, marked when it's the one due now. */
function Rent({ label, level, value, now }: { label: string; level?: number; value: ReactNode; now: boolean }) {
  return (
    <tr className={now ? 'now' : ''}>
      <th scope="row">
        <span className="br-rent">
          {level !== undefined && <Buildings level={level} />}
          {label}
        </span>
      </th>
      <td>{value}</td>
    </tr>
  );
}

/** The contract of a property: rents, costs and what its owner can do. */
export function DeedDialog({ view, name, busy, onMove, onClose, at }: TableProps & { at: number }) {
  const sq = boardRentProperty(at);
  const owner = view.owner[at];
  const level = view.level[at];
  const full = owner !== null && boardRentHasGroup(view, owner, at);
  const due = owner === null ? 0 : boardRentDue(view, at);
  const jailed = boardRentJailed(view, at);
  const charging = owner !== null && !view.mortgaged[at] && !jailed;
  /** A rent of the contract, as it is paid now. */
  const rent = (amount: number) => money(boardRentScaled(view, amount));
  const times = boardRentTimes(view);

  const actions: { type: BoardRentEstate; label: string }[] = view.mortgaged[at]
    ? [{ type: 'redeem', label: t`Togli ipoteca (-${ph({ amount: money(boardRentRedeemCost(at)) })})` }]
    : [{ type: 'mortgage', label: t`Ipoteca (+${ph({ amount: money(boardRentMortgage(at)) })})` }];
  if (sq.kind === 'street')
    actions.unshift(
      { type: 'build', label: t`Costruisci (-${ph({ amount: money(sq.build) })})` },
      { type: 'sell', label: t`Vendi (+${ph({ amount: money(sq.build / 2) })})` },
    );
  const mine = owner !== null && owner === view.me;

  return (
    <Dialog title={t`Contratto`} className="br-deed-dialog" onClose={onClose}>
      <article className="br-deed">
        <header className={sq.kind === 'street' ? `g-${sq.group}` : `k-${sq.kind}`}>
          <h3>{squareName(at)}</h3>
          <span>{t`Prezzo: ${ph({ price: money(sq.price) })}`}</span>
        </header>
        <table>
          <tbody>
            {sq.kind === 'street' && (
              <>
                <Rent label={t`Rendita solo terreno`} value={rent(sq.rent[0])} now={charging && level === 0 && !full} />
                <Rent
                  label={t`Con gruppo completo`}
                  value={rent(sq.rent[0] * 2)}
                  now={charging && level === 0 && full}
                />
                {[1, 2, 3, 4].map((n) => (
                  <Rent
                    key={n}
                    level={n}
                    label={plural(n, { one: 'Con # casa', other: 'Con # case' })}
                    value={rent(sq.rent[n])}
                    now={charging && level === n}
                  />
                ))}
                <Rent
                  level={BOARD_RENT_HOTEL}
                  label={t`Con albergo`}
                  value={rent(sq.rent[BOARD_RENT_HOTEL])}
                  now={charging && level === BOARD_RENT_HOTEL}
                />
              </>
            )}
            {sq.kind === 'station' &&
              BOARD_RENT_STATION_RENT.map((amount, i) => (
                <Rent
                  key={amount}
                  label={plural(i + 1, { one: 'Con # stazione', other: 'Con # stazioni' })}
                  value={rent(amount)}
                  now={charging && due === boardRentScaled(view, amount)}
                />
              ))}
            {sq.kind === 'utility' &&
              BOARD_RENT_UTILITY_RENT.map((dice, i) => (
                <Rent
                  key={dice}
                  label={plural(i + 1, { one: 'Con # società', other: 'Con # società' })}
                  value={t`${ph({ times: timesText(dice * times) })} i dadi`}
                  now={charging && full === (i === 1)}
                />
              ))}
          </tbody>
        </table>
        <footer>
          {times !== 1 && <p>{t`Affitti a ${ph({ times: timesText(times) })}: già contati qui sopra`}</p>}
          {sq.kind === 'street' && <p>{t`Costo casa / albergo: ${ph({ amount: money(sq.build) })} ciascuno`}</p>}
          <p>{t`Valore ipoteca: ${ph({ amount: money(boardRentMortgage(at)) })}`}</p>
        </footer>
      </article>
      <p className="br-deed-owner">
        {owner === null ? t`Ancora della banca` : mine ? t`È tua` : t`Proprietà di ${ph({ name: name(owner) })}`}
        {view.mortgaged[at] && ` · ${t`ipotecata, non si paga affitto`}`}
        {jailed && ` · ${t`in prigione, non si paga affitto`}`}
      </p>
      {mine && (
        <div className="br-deed-actions">
          {actions.map(({ type, label }) => {
            const error = busy ? t`Non puoi farlo adesso` : boardRentEstateError(view, view.me, type, at);
            return (
              <div key={type}>
                <button className="btn small" disabled={error !== null} onClick={() => onMove({ type, at })}>
                  {label}
                </button>
                {error !== null && <small>{tr(error)}</small>}
              </div>
            );
          })}
        </div>
      )}
    </Dialog>
  );
}

/** A property in a list, with its buildings. */
function PropertyRow({ view, at, children }: { view: BoardRentView; at: number; children?: ReactNode }) {
  return (
    <>
      <Swatch at={at} />
      <span className="br-row-name">
        {squareName(at)}
        {view.mortgaged[at] && <small> {t`(ipotecata)`}</small>}
      </span>
      <Buildings level={view.level[at]} />
      {children}
    </>
  );
}

/** Everyone's properties: a tap opens the contract. */
export function EstateDialog({
  view,
  name,
  onClose,
  onOpen,
  onRaise,
  onRedeem,
  player: first,
}: Pick<TableProps, 'view' | 'name' | 'onClose'> & {
  player: number;
  onOpen: (at: number) => void;
  /** Opens the dialog to sell and mortgage several things together. */
  onRaise: () => void;
  /** Opens the dialog to lift several mortgages together. */
  onRedeem: () => void;
}) {
  const [player, setPlayer] = useState(first);
  const owned = boardRentOwned(view, player);
  const cards = view.freeCards[player].length;
  return (
    <Dialog title={t`Proprietà`} onClose={onClose}>
      <PlayerChips view={view} name={name} players={view.players.map((_, i) => i)} value={player} onPick={setPlayer} />
      {owned.length === 0 && <p className="hint">{t`Nessuna proprietà.`}</p>}
      <ul className="br-list">
        {owned.map((at) => (
          <li key={at}>
            <button onClick={() => onOpen(at)}>
              <PropertyRow view={view} at={at}>
                <b>{money(boardRentDue(view, at))}</b>
              </PropertyRow>
            </button>
          </li>
        ))}
      </ul>
      {cards > 0 && (
        <p className="with-icon">
          <KeyRound size={16} /> {t`Uscite gratis di prigione: ${cards}`}
        </p>
      )}
      {player === view.me && boardRentWorth(view, player) > view.cash[player] && (
        <button className="btn br-wide br-raise-open" onClick={onRaise}>
          <HandCoins size={18} /> {t`Vendi e ipoteca`}
        </button>
      )}
      {player === view.me && owned.some((at) => view.mortgaged[at]) && (
        <button className="btn br-wide" onClick={onRedeem}>
          <KeyRound size={18} /> {t`Togli ipoteche`}
        </button>
      )}
    </Dialog>
  );
}

/** Lifts several mortgages at once, for their total. */
export function RedeemDialog({ view, busy, onMove, onClose }: Omit<TableProps, 'name'>) {
  const { me } = view;
  const mortgaged = boardRentOwned(view, me).filter((at) => view.mortgaged[at]);
  const [picked, setPicked] = useState<number[]>([]);
  // What was picked may be gone by now (e.g. sold in a trade).
  const at = picked.filter((i) => mortgaged.includes(i));
  const total = at.reduce((sum, i) => sum + boardRentRedeemCost(i), 0);
  const result = boardRentRedeemAll(view, me, at);
  const error = busy ? t`Non puoi farlo adesso` : result.error === null ? null : tr(result.error);
  const cash = view.cash[me] ?? 0;
  return (
    <Dialog title={t`Togli ipoteche`} onClose={onClose}>
      <p className="hint">{t`Scegli le proprietà: paghi tutto insieme, ipoteca più il 10%.`}</p>
      <div className="br-buttons">
        <button className="btn small" disabled={at.length === mortgaged.length} onClick={() => setPicked(mortgaged)}>
          {t`Seleziona tutte`}
        </button>
        <button className="btn small" disabled={!at.length} onClick={() => setPicked([])}>
          {t`Deseleziona tutte`}
        </button>
      </div>
      <ul className="br-list br-raise">
        {mortgaged.map((i) => (
          <li key={i}>
            <label>
              <input
                type="checkbox"
                checked={at.includes(i)}
                onChange={(e) => setPicked(e.target.checked ? [...at, i] : at.filter((j) => j !== i))}
              />
              <Swatch at={i} />
              <span className="br-row-name">{squareName(i)}</span>
              <b>{money(boardRentRedeemCost(i))}</b>
            </label>
          </li>
        ))}
      </ul>
      <div className="br-raise-total">
        <p className="br-cash-line">
          <HandCoins size={18} />{' '}
          {t`Totale ${ph({ total: money(total) })}: hai ${ph({ amount: money(cash) })}, dopo ${ph({ after: money(cash - total) })}`}
        </p>
        <button
          className="btn primary br-wide"
          disabled={error !== null}
          onClick={() => {
            onMove({ type: 'redeemAll', at });
            onClose();
          }}
        >
          {plural(at.length, { one: 'Togli # ipoteca', other: 'Togli # ipoteche' })}
        </button>
        {error !== null && at.length > 0 && <small className="hint">{error}</small>}
      </div>
    </Dialog>
  );
}

/** Everything that can still be sold or mortgaged. */
const wholeSale = (view: BoardRentView): BoardRentSale => {
  const owned = boardRentOwned(view, view.me);
  return {
    houses: owned.flatMap((at) => (view.level[at] ? [{ at, count: view.level[at] }] : [])),
    mortgages: owned.filter((at) => !view.mortgaged[at]),
  };
};

/** Picks houses to sell and properties to mortgage, then does it all at once. */
export function RaiseDialog({ view, busy, onMove, onClose }: Omit<TableProps, 'name'>) {
  const { me, phase } = view;
  // What was picked may be gone by now (e.g. the time ran out).
  const all = wholeSale(view);
  const [count, setCount] = useState<Record<number, number>>({});
  const [picked, setPicked] = useState<number[]>([]);
  const sold = (at: number) => Math.min(count[at] ?? 0, view.level[at]);
  /** Houses left on the group of `at`: they block its mortgages. */
  const housesLeft = (at: number, sales = sold) => boardRentSiblings(at).some((i) => view.level[i] - sales(i) > 0);
  const owned = boardRentOwned(view, me);
  const sale: BoardRentSale = {
    houses: all.houses.flatMap(({ at }) => (sold(at) ? [{ at, count: sold(at) }] : [])),
    mortgages: all.mortgages.filter((at) => picked.includes(at) && !housesLeft(at)),
  };
  const empty = !sale.houses.length && !sale.mortgages.length;
  const result = boardRentSell(view, me, sale);
  const error = busy ? t`Non puoi farlo adesso` : result.error;
  const amount = result.error === null ? result.amount : 0;
  // The money to find: a debt, or the price of the property for sale.
  const goal =
    phase === 'debt' && view.debts[0].player === me
      ? view.debts[0].amount
      : phase === 'buy' && view.turn === me
        ? boardRentProperty(view.pos[me]).price
        : null;
  const missing = goal === null ? 0 : goal - view.cash[me] - amount;

  /** Can `n` houses be sold on `at`, with the others as picked? */
  const canSell = (at: number, n: number) => {
    if (n < 0 || n > view.level[at]) return false;
    const houses = owned.flatMap((i) => {
      const sales = i === at ? n : sold(i);
      return sales ? [{ at: i, count: sales }] : [];
    });
    return !houses.length || boardRentSell(view, me, { houses, mortgages: [] }).error === null;
  };

  return (
    <Dialog title={t`Vendi e ipoteca`} onClose={onClose}>
      <p className="hint">
        {t`Scegli le case da vendere e le proprietà da ipotecare: si fa tutto insieme. Per ipotecare un gruppo, prima vendi tutte le sue case.`}
      </p>
      <div className="br-buttons">
        <button
          className="btn small"
          onClick={() => {
            setCount(Object.fromEntries(all.houses.map((h) => [h.at, h.count])));
            setPicked(all.mortgages);
          }}
        >
          {t`Seleziona tutto`}
        </button>
        <button
          className="btn small"
          disabled={empty}
          onClick={() => {
            setCount({});
            setPicked([]);
          }}
        >
          {t`Deseleziona tutto`}
        </button>
      </div>
      <ul className="br-list br-raise">
        {owned.map((at) => {
          const sq = boardRentProperty(at);
          const square = squareName(at);
          const n = sold(at);
          return (
            <li key={at}>
              <label>
                <input
                  type="checkbox"
                  checked={sale.mortgages.includes(at)}
                  disabled={view.mortgaged[at] || housesLeft(at)}
                  onChange={(e) => setPicked(e.target.checked ? [...picked, at] : picked.filter((i) => i !== at))}
                  aria-label={t`Ipoteca ${ph({ name: square })}`}
                />
                <Swatch at={at} />
                <span className="br-row-name">
                  {square}
                  <small>
                    {view.mortgaged[at]
                      ? t`(ipotecata)`
                      : sq.kind === 'street' && view.level[at] > n
                        ? t`Vendi (+${ph({ amount: money(sq.build / 2) })})`
                        : t`Ipoteca (+${ph({ amount: money(boardRentMortgage(at)) })})`}
                  </small>
                </span>
                <Buildings level={view.level[at] - n} />
              </label>
              {sq.kind === 'street' && view.level[at] > 0 && (
                <span className="br-raise-houses">
                  <button
                    className="br-step"
                    disabled={!canSell(at, n + 1)}
                    onClick={() => setCount({ ...count, [at]: n + 1 })}
                    aria-label={t`Vendi su ${ph({ name: square })}`}
                  >
                    −
                  </button>
                  <button
                    className="br-step"
                    disabled={!canSell(at, n - 1)}
                    onClick={() => setCount({ ...count, [at]: n - 1 })}
                    aria-label={t`Tieni la casa su ${ph({ name: square })}`}
                  >
                    +
                  </button>
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <div className="br-raise-total">
        <p className="br-cash-line">
          <HandCoins size={18} />{' '}
          {t`Hai ${ph({ amount: money(view.cash[me] ?? 0) })}, dopo ${ph({ after: money((view.cash[me] ?? 0) + amount) })}`}
        </p>
        {goal !== null && (
          <p className={missing > 0 ? 'hint' : 'hint br-enough'}>
            {missing > 0
              ? t`Ti servono ${ph({ goal: money(goal) })}: mancano ancora ${ph({ missing: money(missing) })}.`
              : t`Ti servono ${ph({ goal: money(goal) })}: bastano.`}
          </p>
        )}
        <button
          className="btn primary br-wide"
          disabled={error !== null}
          onClick={() => {
            onMove({ type: 'raise', ...sale });
            onClose();
          }}
        >
          {amount ? t`Conferma (+${ph({ amount: money(amount) })})` : t`Conferma`}
        </button>
        <p className="hint br-reason">{error === null || empty ? '' : tr(error)}</p>
      </div>
    </Dialog>
  );
}

function PlayerChips({
  view,
  name,
  players,
  value,
  onPick,
}: {
  view: BoardRentView;
  name: (player: number) => string;
  players: number[];
  value: number | null;
  onPick: (player: number) => void;
}) {
  return (
    <div className="chips br-chips" role="group" aria-label={t`Giocatori`}>
      {players.map((i) => (
        <button
          key={view.players[i]}
          className={i === value ? 'active' : ''}
          aria-pressed={i === value}
          onClick={() => onPick(i)}
        >
          <Pawn player={i} /> {name(i)}
        </button>
      ))}
    </div>
  );
}

/** Your complete groups, to build and sell. */
export function BuildDialog({ view, busy, onMove, onClose }: TableProps) {
  const groups = Object.values(BOARD_RENT_GROUPS).filter((g) => view.me >= 0 && boardRentHasGroup(view, view.me, g[0]));
  const can = (type: BoardRentEstate, at: number) => !busy && boardRentEstateError(view, view.me, type, at) === null;
  return (
    <Dialog title={t`Costruisci`} onClose={onClose}>
      <p className="hint">
        {groups.length && view.landing
          ? t`Puoi costruire solo sulla proprietà dove ti sei appena fermato, se hai tutto il gruppo. Dopo 4 case viene l'albergo. Vendendo riprendi metà del costo.`
          : groups.length
            ? t`Costruisci in modo uniforme: prima una casa su ogni proprietà del gruppo, poi la seconda. Dopo 4 case viene l'albergo. Vendendo riprendi metà del costo.`
            : t`Per costruire ti servono tutte le proprietà di un colore.`}
      </p>
      {groups.map((group) => {
        const sq = boardRentProperty(group[0]);
        const cost = sq.kind === 'street' ? sq.build : 0;
        return (
          <section key={group[0]} className="br-build-group">
            <h3>{t`Ogni casa o albergo: ${ph({ amount: money(cost) })}`}</h3>
            <ul className="br-list">
              {group.map((at) => (
                <li key={at}>
                  <PropertyRow view={view} at={at} />
                  <button
                    className="br-step"
                    disabled={!can('sell', at)}
                    onClick={() => onMove({ type: 'sell', at })}
                    aria-label={t`Vendi su ${ph({ name: squareName(at) })}`}
                  >
                    −
                  </button>
                  <button
                    className="br-step"
                    disabled={!can('build', at)}
                    onClick={() => onMove({ type: 'build', at })}
                    aria-label={t`Costruisci su ${ph({ name: squareName(at) })}`}
                  >
                    +
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      <p className="br-cash-line">
        <HandCoins size={18} /> {t`Hai ${ph({ amount: money(view.cash[view.me] ?? 0) })}`}
      </p>
    </Dialog>
  );
}

const NOTHING: BoardRentGoods = { cash: 0, properties: [], freeCards: 0 };

/** One side of a trade, to fill in. */
function GoodsForm({
  view,
  player,
  title,
  value,
  onChange,
}: {
  view: BoardRentView;
  player: number;
  title: string;
  value: BoardRentGoods;
  onChange: (goods: BoardRentGoods) => void;
}) {
  const cards = view.freeCards[player].length;
  const toggle = (at: number) =>
    onChange({
      ...value,
      properties: value.properties.includes(at) ? value.properties.filter((i) => i !== at) : [...value.properties, at],
    });
  return (
    <fieldset className="br-goods">
      <legend>{title}</legend>
      <label className="br-money">
        $
        <input
          type="number"
          inputMode="numeric"
          min={0}
          max={view.cash[player]}
          step={10}
          value={value.cash || ''}
          placeholder="0"
          aria-label={t`${title}: soldi`}
          onChange={(e) => onChange({ ...value, cash: Math.max(0, Math.floor(Number(e.target.value) || 0)) })}
        />
        <small>{t`su ${ph({ amount: money(view.cash[player]) })}`}</small>
      </label>
      <ul className="br-list">
        {boardRentOwned(view, player).map((at) => (
          <li key={at}>
            <label>
              <input
                type="checkbox"
                checked={value.properties.includes(at)}
                disabled={boardRentGroupBuilt(view, at)}
                onChange={() => toggle(at)}
              />
              <PropertyRow view={view} at={at} />
            </label>
          </li>
        ))}
      </ul>
      {cards > 0 && (
        <div className="br-card-count">
          <KeyRound size={16} /> {t`Uscite gratis di prigione`}
          <select
            value={value.freeCards}
            aria-label={t`${title}: uscite gratis di prigione`}
            onChange={(e) => onChange({ ...value, freeCards: Number(e.target.value) })}
          >
            {Array.from({ length: cards + 1 }, (_, n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </div>
      )}
    </fieldset>
  );
}

/** Proposes a trade to another player, or answers `counter` with a different one. */
export function TradeDialog({ view, name, busy, onMove, onClose, counter }: TableProps & { counter?: BoardRentTrade }) {
  const { me } = view;
  const others = view.players.flatMap((_, i) => (i !== me && view.alive[i] ? [i] : []));
  const [to, setTo] = useState(counter?.from ?? others[0]);
  // A counter-offer starts from the offer, seen from this side.
  const [give, setGive] = useState(counter?.get ?? NOTHING);
  const [get, setGet] = useState(counter?.give ?? NOTHING);
  const mine = counter
    ? view.trade?.id === counter.id
    : !busy && view.turn === me && !view.trade && (view.phase === 'roll' || view.phase === 'end');
  const late = counter ? t`La proposta non c'è più` : t`Puoi proporre scambi nel tuo turno`;
  const error = mine ? boardRentTradeError(view, { from: me, to, give, get }) : late;
  return (
    <Dialog
      title={counter ? t`Rilancia a ${ph({ name: name(to) })}` : t`Proponi uno scambio`}
      className="br-trade-dialog"
      onClose={onClose}
    >
      {!counter && (
        <PlayerChips
          view={view}
          name={name}
          players={others}
          value={to}
          onPick={(i) => {
            setTo(i);
            setGet(NOTHING);
          }}
        />
      )}
      <div className="br-trade-sides">
        <GoodsForm view={view} player={me} title={t`Dai`} value={give} onChange={setGive} />
        <GoodsForm view={view} player={to} title={t`Ricevi`} value={get} onChange={setGet} />
      </div>
      <button
        className="btn primary br-wide"
        disabled={error !== null}
        onClick={() => {
          onMove(counter ? { type: 'counter', id: counter.id, give, get } : { type: 'trade', to, give, get });
          onClose();
        }}
      >
        <ArrowLeftRight size={18} /> {counter ? t({ message: 'Rilancia', context: 'trade' }) : t`Proponi`}
      </button>
      <p className="hint br-reason">{error === null ? '' : tr(error)}</p>
    </Dialog>
  );
}

/** What a side of a trade holds, read only. */
export function Goods({ view, goods, title }: { view: BoardRentView; goods: BoardRentGoods; title: string }) {
  return (
    <div className="br-goods">
      <b>{title}</b>
      <ul className="br-list">
        {goods.cash > 0 && (
          <li>
            <HandCoins size={16} /> {money(goods.cash)}
          </li>
        )}
        {goods.properties.map((at) => (
          <li key={at}>
            <PropertyRow view={view} at={at} />
          </li>
        ))}
        {goods.freeCards > 0 && (
          <li>
            <KeyRound size={16} /> {t`Uscite gratis di prigione: ${ph({ cards: goods.freeCards })}`}
          </li>
        )}
      </ul>
    </div>
  );
}

export const BuildIcon = Hammer;

/** Who got which properties for free at the start. */
export function DealtDialog({ view, name, onClose }: Pick<TableProps, 'view' | 'name' | 'onClose'>) {
  const dealt = view.log.flatMap(({ event }) => (event.kind === 'dealt' ? [event] : []));
  return (
    <Dialog title={t`Proprietà assegnate`} onClose={onClose}>
      {dealt.map(({ player, properties }) => (
        <section key={player} className="br-dealt">
          <h3>
            <Pawn player={player} /> {name(player)}
          </h3>
          <ul className="br-list">
            {properties.map((at) => (
              <li key={at}>
                <PropertyRow view={view} at={at} />
              </li>
            ))}
          </ul>
        </section>
      ))}
      <button className="btn primary br-wide" onClick={onClose}>
        {t`Si gioca!`}
      </button>
    </Dialog>
  );
}
