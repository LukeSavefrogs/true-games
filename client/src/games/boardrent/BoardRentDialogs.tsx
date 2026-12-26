import { NumberField } from '@base-ui/react/number-field';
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
import { ArrowLeftRight, Hammer, HandCoins, KeyRound } from 'lucide-react';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { Choice } from '../../components/ui/Choice';
import { Dialog as BaseDialog } from '../../components/Dialog';
import { Buildings, Pawn } from './BoardRentBoard';
import { useSkin } from './skins';
import { timesText } from './log';
import { CheckMark } from '../../components/ui/CheckMark';
import { SelectField } from '../../components/ui/SelectField';
import { Button } from '../../components/ui/Button';

interface TableProps {
  view: BoardRentView;
  name: (player: number) => string;
  /** No moves while the pawn is moving. */
  busy: boolean;
  onMove: (move: BoardRentMove) => void;
  onClose: () => void;
}

/** A window with the colours of the theme. */
function Dialog({ className = '', ...props }: ComponentProps<typeof BaseDialog>) {
  return <BaseDialog className={`br-dialog ${useSkin().className} ${className}`} {...props} />;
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
  const { money, squareName, words, errorText, motif, stamp } = useSkin();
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
    ? [{ type: 'redeem', label: t`Redeem (-${ph({ amount: money(boardRentRedeemCost(at)) })})` }]
    : [{ type: 'mortgage', label: t`Mortgage (+${ph({ amount: money(boardRentMortgage(at)) })})` }];
  if (sq.kind === 'street')
    actions.unshift(
      { type: 'build', label: t`Build (-${ph({ amount: money(sq.build) })})` },
      { type: 'sell', label: t`Sell (+${ph({ amount: money(sq.build / 2) })})` },
    );
  const mine = owner !== null && owner === view.me;

  return (
    <Dialog title={t`Contract`} className="br-deed-dialog" onClose={onClose}>
      <article className="br-deed">
        <header className={sq.kind === 'street' ? `g-${sq.group} ${motif?.(at) ?? ''}` : `k-${sq.kind}`}>
          <h3>{squareName(at)}</h3>
          <span>{t`Price: ${ph({ price: money(sq.price) })}`}</span>
        </header>
        <table>
          <tbody>
            {sq.kind === 'street' && (
              <>
                <Rent label={t`Rent, land only`} value={rent(sq.rent[0])} now={charging && level === 0 && !full} />
                <Rent
                  label={t`With the whole group`}
                  value={rent(sq.rent[0] * 2)}
                  now={charging && level === 0 && full}
                />
                {[1, 2, 3, 4].map((n) => (
                  <Rent
                    key={n}
                    level={n}
                    label={words.withHouses(n)}
                    value={rent(sq.rent[n])}
                    now={charging && level === n}
                  />
                ))}
                <Rent
                  level={BOARD_RENT_HOTEL}
                  label={words.withHotel()}
                  value={rent(sq.rent[BOARD_RENT_HOTEL])}
                  now={charging && level === BOARD_RENT_HOTEL}
                />
              </>
            )}
            {sq.kind === 'station' &&
              BOARD_RENT_STATION_RENT.map((amount, i) => (
                <Rent
                  key={amount}
                  label={words.withStations(i + 1)}
                  value={rent(amount)}
                  now={charging && due === boardRentScaled(view, amount)}
                />
              ))}
            {sq.kind === 'utility' &&
              BOARD_RENT_UTILITY_RENT.map((dice, i) => (
                <Rent
                  key={dice}
                  label={plural(i + 1, { one: 'With # company', other: 'With # companies' })}
                  value={t`${ph({ times: timesText(dice * times) })} the dice`}
                  now={charging && full === (i === 1)}
                />
              ))}
          </tbody>
        </table>
        <footer>
          {times !== 1 && <p>{t`Rents at ${ph({ times: timesText(times) })}: already counted above`}</p>}
          {sq.kind === 'street' && <p>{words.buildCost(money(sq.build))}</p>}
          <p>{t`Mortgage value: ${ph({ amount: money(boardRentMortgage(at)) })}`}</p>
          {stamp?.(squareName(at))}
        </footer>
      </article>
      <p className="br-deed-owner">
        {owner === null ? t`Still the bank's` : mine ? t`It's yours` : t`Owned by ${ph({ name: name(owner) })}`}
        {view.mortgaged[at] && ` · ${t`mortgaged, no rent is due`}`}
        {jailed && ` · ${words.noRent()}`}
      </p>
      {mine && (
        <div className="br-deed-actions">
          {actions.map(({ type, label }) => {
            const error = busy ? t`You can't do that now` : boardRentEstateError(view, view.me, type, at);
            return (
              <div key={type}>
                <Button className="btn small" disabled={error !== null} onClick={() => onMove({ type, at })}>
                  {label}
                </Button>
                {error !== null && <small>{errorText(error)}</small>}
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
  const { squareName } = useSkin();
  return (
    <>
      <Swatch at={at} />
      <span className="br-row-name">
        {squareName(at)}
        {view.mortgaged[at] && <small> {t`(mortgaged)`}</small>}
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
  const { money, words } = useSkin();
  const [player, setPlayer] = useState(first);
  const owned = boardRentOwned(view, player);
  const cards = view.freeCards[player].length;
  return (
    <Dialog title={t`Properties`} onClose={onClose}>
      <PlayerChips view={view} name={name} players={view.players.map((_, i) => i)} value={player} onPick={setPlayer} />
      {owned.length === 0 && <p className="hint">{t`No properties.`}</p>}
      <ul className="br-list">
        {owned.map((at) => (
          <li key={at}>
            <Button onClick={() => onOpen(at)}>
              <PropertyRow view={view} at={at}>
                <b>{money(boardRentDue(view, at))}</b>
              </PropertyRow>
            </Button>
          </li>
        ))}
      </ul>
      {cards > 0 && (
        <p className="with-icon">
          <KeyRound size={16} /> {words.freeCardsCount(cards)}
        </p>
      )}
      {player === view.me && boardRentWorth(view, player) > view.cash[player] && (
        <Button className="btn br-wide br-raise-open" onClick={onRaise}>
          <HandCoins size={18} /> {t`Sell and mortgage`}
        </Button>
      )}
      {player === view.me && owned.some((at) => view.mortgaged[at]) && (
        <Button className="btn br-wide" onClick={onRedeem}>
          <KeyRound size={18} /> {t`Lift mortgages`}
        </Button>
      )}
    </Dialog>
  );
}

/** Lifts several mortgages at once, for their total. */
export function RedeemDialog({ view, busy, onMove, onClose }: Omit<TableProps, 'name'>) {
  const { money, squareName, errorText } = useSkin();
  const { me } = view;
  const mortgaged = boardRentOwned(view, me).filter((at) => view.mortgaged[at]);
  const [picked, setPicked] = useState<number[]>([]);
  // What was picked may be gone by now (e.g. sold in a trade).
  const at = picked.filter((i) => mortgaged.includes(i));
  const total = at.reduce((sum, i) => sum + boardRentRedeemCost(i), 0);
  const result = boardRentRedeemAll(view, me, at);
  const error = busy ? t`You can't do that now` : result.error === null ? null : errorText(result.error);
  const cash = view.cash[me] ?? 0;
  return (
    <Dialog title={t`Lift mortgages`} onClose={onClose}>
      <p className="hint">{t`Choose the properties: you pay for all of them at once, the mortgage plus 10%.`}</p>
      <div className="br-buttons">
        <Button className="btn small" disabled={at.length === mortgaged.length} onClick={() => setPicked(mortgaged)}>
          {t`Select all`}
        </Button>
        <Button className="btn small" disabled={!at.length} onClick={() => setPicked([])}>
          {t`Deselect all`}
        </Button>
      </div>
      <ul className="br-list br-raise">
        {mortgaged.map((i) => (
          <li key={i}>
            <label>
              <CheckMark
                checked={at.includes(i)}
                onChange={(on) => setPicked(on ? [...at, i] : at.filter((j) => j !== i))}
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
          {t`Total ${ph({ total: money(total) })}: you have ${ph({ amount: money(cash) })}, then ${ph({ after: money(cash - total) })}`}
        </p>
        <Button
          className="btn primary br-wide"
          disabled={error !== null}
          onClick={() => {
            onMove({ type: 'redeemAll', at });
            onClose();
          }}
        >
          {plural(at.length, { one: 'Lift # mortgage', other: 'Lift # mortgages' })}
        </Button>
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
  const { money, squareName, words, errorText } = useSkin();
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
  const error = busy ? t`You can't do that now` : result.error;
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
    <Dialog title={t`Sell and mortgage`} onClose={onClose}>
      <p className="hint">{words.raiseHint()}</p>
      <div className="br-buttons">
        <Button
          className="btn small"
          onClick={() => {
            setCount(Object.fromEntries(all.houses.map((h) => [h.at, h.count])));
            setPicked(all.mortgages);
          }}
        >
          {t({ message: 'Select all', context: 'trade' })}
        </Button>
        <Button
          className="btn small"
          disabled={empty}
          onClick={() => {
            setCount({});
            setPicked([]);
          }}
        >
          {t`Clear all`}
        </Button>
      </div>
      <ul className="br-list br-raise">
        {owned.map((at) => {
          const sq = boardRentProperty(at);
          const square = squareName(at);
          const n = sold(at);
          return (
            <li key={at}>
              <label>
                <CheckMark
                  checked={sale.mortgages.includes(at)}
                  disabled={view.mortgaged[at] || housesLeft(at)}
                  onChange={(on) => setPicked(on ? [...picked, at] : picked.filter((i) => i !== at))}
                  name={t`Mortgage ${ph({ name: square })}`}
                />
                <Swatch at={at} />
                <span className="br-row-name">
                  {square}
                  <small>
                    {view.mortgaged[at]
                      ? t`(mortgaged)`
                      : sq.kind === 'street' && view.level[at] > n
                        ? t`Sell (+${ph({ amount: money(sq.build / 2) })})`
                        : t`Mortgage (+${ph({ amount: money(boardRentMortgage(at)) })})`}
                  </small>
                </span>
                <Buildings level={view.level[at] - n} />
              </label>
              {sq.kind === 'street' && view.level[at] > 0 && (
                <span className="br-raise-houses">
                  <Button
                    className="br-step"
                    disabled={!canSell(at, n + 1)}
                    onClick={() => setCount({ ...count, [at]: n + 1 })}
                    aria-label={t`Sell on ${ph({ name: square })}`}
                  >
                    −
                  </Button>
                  <Button
                    className="br-step"
                    disabled={!canSell(at, n - 1)}
                    onClick={() => setCount({ ...count, [at]: n - 1 })}
                    aria-label={words.keepHouse(square)}
                  >
                    +
                  </Button>
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <div className="br-raise-total">
        <p className="br-cash-line">
          <HandCoins size={18} />{' '}
          {t`You have ${ph({ amount: money(view.cash[me] ?? 0) })}, then ${ph({ after: money((view.cash[me] ?? 0) + amount) })}`}
        </p>
        {goal !== null && (
          <p className={missing > 0 ? 'hint' : 'hint br-enough'}>
            {missing > 0
              ? t`You need ${ph({ goal: money(goal) })}: still ${ph({ missing: money(missing) })} short.`
              : t`You need ${ph({ goal: money(goal) })}: that's enough.`}
          </p>
        )}
        <Button
          className="btn primary br-wide"
          disabled={error !== null}
          onClick={() => {
            onMove({ type: 'raise', ...sale });
            onClose();
          }}
        >
          {amount ? t`Confirm (+${ph({ amount: money(amount) })})` : t`Confirm`}
        </Button>
        <p className="hint br-reason">{error === null || empty ? '' : errorText(error)}</p>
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
    <Choice
      className="chips br-chips"
      label={t`Players`}
      options={players.map((i) => ({
        value: i,
        label: (
          <>
            <Pawn player={i} /> {name(i)}
          </>
        ),
      }))}
      value={value}
      onChange={onPick}
    />
  );
}

/** Your complete groups, to build and sell. */
export function BuildDialog({ view, busy, onMove, onClose }: TableProps) {
  const { money, squareName, words } = useSkin();
  const groups = Object.values(BOARD_RENT_GROUPS).filter((g) => view.me >= 0 && boardRentHasGroup(view, view.me, g[0]));
  const can = (type: BoardRentEstate, at: number) => !busy && boardRentEstateError(view, view.me, type, at) === null;
  return (
    <Dialog title={t`Build`} onClose={onClose}>
      <p className="hint">
        {groups.length && view.landing
          ? words.buildWhereStopped()
          : groups.length
            ? words.buildEvenly()
            : t`To build you need all the properties of a color.`}
      </p>
      {groups.map((group) => {
        const sq = boardRentProperty(group[0]);
        const cost = sq.kind === 'street' ? sq.build : 0;
        return (
          <section key={group[0]} className="br-build-group">
            <h3>{words.eachBuilding(money(cost))}</h3>
            <ul className="br-list">
              {group.map((at) => (
                <li key={at}>
                  <PropertyRow view={view} at={at} />
                  <Button
                    className="br-step"
                    disabled={!can('sell', at)}
                    onClick={() => onMove({ type: 'sell', at })}
                    aria-label={t`Sell on ${ph({ name: squareName(at) })}`}
                  >
                    −
                  </Button>
                  <Button
                    className="br-step"
                    disabled={!can('build', at)}
                    onClick={() => onMove({ type: 'build', at })}
                    aria-label={t`Build on ${ph({ name: squareName(at) })}`}
                  >
                    +
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      <p className="br-cash-line">
        <HandCoins size={18} /> {t`You have ${ph({ amount: money(view.cash[view.me] ?? 0) })}`}
      </p>
    </Dialog>
  );
}

/** Money to write: digits only. */
const PLAIN = { useGrouping: false, maximumFractionDigits: 0 };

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
  const { money, coin, words } = useSkin();
  const cards = view.freeCards[player].length;
  const toggle = (at: number) =>
    onChange({
      ...value,
      properties: value.properties.includes(at) ? value.properties.filter((i) => i !== at) : [...value.properties, at],
    });
  return (
    <fieldset className="br-goods">
      <legend>{title}</legend>
      {/* biome-ignore lint/a11y/noLabelWithoutControl: the field brings its own input */}
      <label className="br-money">
        {coin}
        <NumberField.Root
          min={0}
          max={view.cash[player]}
          // Too much money stays as written, and the trade says it.
          allowOutOfRange
          step={10}
          format={PLAIN}
          value={value.cash || null}
          onValueChange={(cash) => onChange({ ...value, cash: Math.max(0, Math.floor(cash ?? 0)) })}
        >
          <NumberField.Input placeholder="0" aria-label={t`${title}: money`} />
        </NumberField.Root>
        <small>{t`of ${ph({ amount: money(view.cash[player]) })}`}</small>
      </label>
      <ul className="br-list">
        {boardRentOwned(view, player).map((at) => (
          <li key={at}>
            <label>
              <CheckMark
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
          <KeyRound size={16} /> {words.freeCards()}
          <SelectField
            name={words.freeCardsOf(title)}
            options={Array.from({ length: cards + 1 }, (_, n) => ({ value: n, label: n }))}
            value={value.freeCards}
            onChange={(freeCards) => onChange({ ...value, freeCards })}
          />
        </div>
      )}
    </fieldset>
  );
}

/** Proposes a trade to another player, or answers `counter` with a different one. */
export function TradeDialog({ view, name, busy, onMove, onClose, counter }: TableProps & { counter?: BoardRentTrade }) {
  const { errorText } = useSkin();
  const { me } = view;
  const others = view.players.flatMap((_, i) => (i !== me && view.alive[i] ? [i] : []));
  const [to, setTo] = useState(counter?.from ?? others[0]);
  // A counter-offer starts from the offer, seen from this side.
  const [give, setGive] = useState(counter?.get ?? NOTHING);
  const [get, setGet] = useState(counter?.give ?? NOTHING);
  const mine = counter
    ? view.trade?.id === counter.id
    : !busy && view.turn === me && !view.trade && (view.phase === 'roll' || view.phase === 'end');
  const late = counter ? t`The offer is no longer there` : t`You can propose trades on your turn`;
  const error = mine ? boardRentTradeError(view, { from: me, to, give, get }) : late;
  return (
    <Dialog
      title={counter ? t`Counter-offer to ${ph({ name: name(to) })}` : t`Propose a trade`}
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
        <GoodsForm view={view} player={me} title={t`You give`} value={give} onChange={setGive} />
        <GoodsForm view={view} player={to} title={t`You get`} value={get} onChange={setGet} />
      </div>
      <Button
        className="btn primary br-wide"
        disabled={error !== null}
        onClick={() => {
          onMove(counter ? { type: 'counter', id: counter.id, give, get } : { type: 'trade', to, give, get });
          onClose();
        }}
      >
        <ArrowLeftRight size={18} /> {counter ? t({ message: 'Counter-offer', context: 'trade' }) : t`Propose`}
      </Button>
      <p className="hint br-reason">{error === null ? '' : errorText(error)}</p>
    </Dialog>
  );
}

/** What a side of a trade holds, read only. */
export function Goods({ view, goods, title }: { view: BoardRentView; goods: BoardRentGoods; title: string }) {
  const { money, words } = useSkin();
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
            <KeyRound size={16} /> {words.freeCardsCount(goods.freeCards)}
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
    <Dialog title={t`Properties dealt`} onClose={onClose}>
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
      <Button className="btn primary br-wide" onClick={onClose}>
        {t`Let's play!`}
      </Button>
    </Dialog>
  );
}
